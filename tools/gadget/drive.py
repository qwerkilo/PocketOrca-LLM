#!/usr/bin/env python3
"""Drive the fork's frida-gadget build (listen mode, 127.0.0.1:27042).

Usage:
  python3 tools/gadget/drive.py <agent.js> <rpc_method> [args_json]

  args_json is a JSON array passed to exports_sync.<rpc_method>(...).
  Example:
    python3 tools/gadget/drive.py tools/gadget/domprobe.js dom '[]'
    python3 tools/gadget/drive.py tools/gadget/domprobe.js goto '["pageSearch"]'
"""
import frida
import json
import sys
import time

HOST = "127.0.0.1"
PORT = 27042


def connect():
    dm = frida.get_device_manager()
    dev = dm.add_remote_device("%s:%d" % (HOST, PORT))
    procs = dev.enumerate_processes()
    if not procs:
        raise SystemExit("gadget connected but no process candidates — is the app running?")
    # in gadget listen mode the process enumerates as 'Gadget', not the package name
    pid = [p.pid for p in procs if p.name in ("Gadget", "com.dawoer.npullm")]
    if not pid:
        print("candidates:", [(p.pid, p.name) for p in procs])
        raise SystemExit("no attachable process")
    return dev, pid[0]


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    agent_path = sys.argv[1]
    method = sys.argv[2]
    args = json.loads(sys.argv[3]) if len(sys.argv) > 3 else []

    dev, pid = connect()
    print("# attached pid", pid, file=sys.stderr)
    session = dev.attach(pid)
    script = session.create_script(open(agent_path, encoding="utf-8").read())

    def on_message(message, data):
        if message.get("type") == "error":
            print("[agent-error]", message.get("description"))
        elif message.get("type") == "send":
            print("[msg]", json.dumps(message.get("payload"), ensure_ascii=False))
    script.on("message", on_message)
    script.load()

    t0 = time.time()
    result = getattr(script.exports_sync, method)(*args)
    dt = time.time() - t0
    print(json.dumps(result, ensure_ascii=False, indent=2) if not isinstance(result, str) else result)
    print("# rpc wall %.3fs" % dt, file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
