// frida agent: minimal connectivity probe for the fork vc226-gadget build.
rpc.exports = {
  info() {
    return {
      pid: Process.id,
      arch: Process.arch,
      platform: Process.platform,
      pageSize: Process.pageSize,
      modules: Process.enumerateModules().length,
    };
  },
};
