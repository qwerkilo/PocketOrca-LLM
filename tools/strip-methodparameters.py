#!/usr/bin/env python3
"""Strip the MethodParameters attribute from Java .class files.

javac 21 emits a MethodParameters attribute for the implicit outer-instance
parameter of non-static inner-class constructors.  The parameter has no name
and d8/R8 8.2.2 dereferences it without a null check, aborting the dex step.
The attribute only feeds reflection Parameter.getName(); removing it is safe.

Usage:
    strip-methodparameters.py FILE_OR_DIR [FILE_OR_DIR ...]

Directories are walked recursively.  Files are rewritten atomically and the
operation is idempotent.  Exit status is non-zero on malformed input.
"""
import os
import struct
import sys
import tempfile

# Constant-pool tags that occupy one slot (Long/Double take two).
CP_SIZES = {
    1: None,   # Utf8: variable
    3: 4,      # Integer
    4: 4,      # Float
    5: 8,      # Long (two slots)
    6: 8,      # Double (two slots)
    7: 2,      # Class
    8: 2,      # String
    9: 4,      # Fieldref
    10: 4,     # Methodref
    11: 4,     # InterfaceMethodref
    12: 4,     # NameAndType
    15: 3,     # MethodHandle
    16: 2,     # MethodType
    17: 4,     # Dynamic
    18: 4,     # InvokeDynamic
    19: 2,     # Module
    20: 2,     # Package
}


class ClassFormatError(Exception):
    pass


class Reader:
    def __init__(self, data):
        self.data = data
        self.pos = 0

    def u1(self):
        v = self.data[self.pos]
        self.pos += 1
        return v

    def u2(self):
        v = struct.unpack_from(">H", self.data, self.pos)[0]
        self.pos += 2
        return v

    def u4(self):
        v = struct.unpack_from(">I", self.data, self.pos)[0]
        self.pos += 4
        return v

    def take(self, n):
        v = self.data[self.pos:self.pos + n]
        if len(v) != n:
            raise ClassFormatError("truncated class file")
        self.pos += n
        return v


def parse_constant_pool(r):
    count = r.u2()
    utf8 = {}
    i = 1
    while i < count:
        tag = r.u1()
        if tag == 1:
            length = r.u2()
            raw = r.take(length)
            utf8[i] = raw
        elif tag in CP_SIZES and CP_SIZES[tag] is not None:
            r.take(CP_SIZES[tag])
        else:
            raise ClassFormatError("unknown constant-pool tag %d" % tag)
        i += 2 if tag in (5, 6) else 1
    return utf8


def skip_attributes(r):
    count = r.u2()
    for _ in range(count):
        r.u2()
        r.take(r.u4())


def strip(data):
    r = Reader(data)
    if r.u4() != 0xCAFEBABE:
        raise ClassFormatError("bad magic")
    r.u2()  # minor
    r.u2()  # major
    utf8 = parse_constant_pool(r)

    # class header up to the methods table is copied verbatim
    r.u2()  # access_flags
    r.u2()  # this_class
    r.u2()  # super_class
    r.take(2 * r.u2())  # interfaces

    # fields
    fields_count = r.u2()
    for _ in range(fields_count):
        r.take(6)  # access_flags, name_index, descriptor_index
        skip_attributes(r)

    methods_start = r.pos
    methods_count = r.u2()
    out = bytearray(data[:methods_start])
    out += struct.pack(">H", methods_count)
    removed = 0
    for _ in range(methods_count):
        header_start = r.pos
        r.take(6)  # access_flags, name_index, descriptor_index
        attrs_count = r.u2()
        kept = []
        for _ in range(attrs_count):
            name_index = r.u2()
            length = r.u4()
            body = r.take(length)
            name = utf8.get(name_index, b"")
            if name == b"MethodParameters":
                removed += 1
                continue
            kept.append((name_index, length, body))
        out += data[header_start:header_start + 6]
        out += struct.pack(">H", len(kept))
        for name_index, length, body in kept:
            out += struct.pack(">HI", name_index, length)
            out += body

    # class-level attributes follow the methods table unchanged
    out += data[r.pos:]
    return bytes(out), removed


def rewrite(path):
    with open(path, "rb") as f:
        data = f.read()
    new, removed = strip(data)
    if removed == 0:
        return 0
    directory = os.path.dirname(path)
    fd, tmp = tempfile.mkstemp(prefix=".strip-mp-", dir=directory)
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(new)
        os.chmod(tmp, os.stat(path).st_mode & 0o777)
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp):
            os.unlink(tmp)
    return removed


def main(argv):
    if len(argv) < 2:
        print(__doc__.strip(), file=sys.stderr)
        return 2
    paths = []
    for arg in argv[1:]:
        if os.path.isdir(arg):
            for base, _dirs, files in os.walk(arg):
                for name in files:
                    if name.endswith(".class"):
                        paths.append(os.path.join(base, name))
        elif os.path.isfile(arg):
            paths.append(arg)
        else:
            print("strip-methodparameters: no such path: %s" % arg, file=sys.stderr)
            return 2
    total = 0
    for path in paths:
        try:
            total += rewrite(path)
        except (OSError, ClassFormatError, IndexError, struct.error) as exc:
            print("strip-methodparameters: %s: %s" % (path, exc), file=sys.stderr)
            return 1
    print("strip-methodparameters: removed %d attribute(s) from %d class file(s)"
          % (total, len(paths)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
