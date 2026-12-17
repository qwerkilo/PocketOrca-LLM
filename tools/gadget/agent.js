// Frida 17 agent for the fork vc226-gadget build (frida 17.32.1).
// frida 17 no longer bundles the Java bridge, so it must be imported and the
// script compiled with frida-compile (see tools/gadget/build-agent.sh).
//
// Usage (host side): python3 tools/gadget/drive.py agent.bundle.js <rpc> [args]
import Java from "frida-java-bridge";

var CMD = [];
var hooked = false;
var pendingJs = null;   // { resolve, reject } for the in-flight evalJs

// register the ValueCallback + Runnable proxies once
var ValueCb = null;
var UiRunnable = null;

function ensureProxies() {
  if (ValueCb) return;
  ValueCb = Java.registerClass({
    name: "com.dawoer.frida.JsValueCallback",
    implements: [Java.use("android.webkit.ValueCallback")],
    methods: {
      onReceiveValue: function (v) {
        var p = pendingJs;
        pendingJs = null;
        if (p) p.resolve(String(v));
      },
    },
  });
  UiRunnable = Java.registerClass({
    name: "com.dawoer.frida.UiRunnable",
    implements: [Java.use("java.lang.Runnable")],
    methods: {
      run: function () {
        if (!pendingRun) return;
        var r = pendingRun;
        pendingRun = null;
        r();
      },
    },
  });
}

var pendingRun = null;

function onUi(cb) {
  ensureProxies();
  pendingRun = cb;
  var Handler = Java.use("android.os.Handler");
  var Looper = Java.use("android.os.Looper");
  Handler.$new(Looper.getMainLooper()).post(UiRunnable.$new());
}

var cachedWebView = null;
function webView(cb) {
  // Java.choose must NOT run on the UI thread (heap enumeration suspends the VM,
  // which deadlocks against the calling thread). Pick on the frida thread, cache.
  if (cachedWebView) return cb(cachedWebView);
  Java.choose("android.webkit.WebView", {
    onMatch: function (wv) {
      if (cachedWebView) return;
      cachedWebView = wv;
      cb(wv);
    },
    onComplete: function () {
      if (!cachedWebView) cb(null);
    },
  });
}

function evalJs(js) {
  return new Promise(function (resolve, reject) {
    Java.perform(function () {
      ensureProxies();
      webView(function (wv) {
        if (!wv) return reject("no webview matched");
        onUi(function () {
          pendingJs = { resolve: resolve, reject: reject };
          try {
            wv.evaluateJavascript.overload(
              "java.lang.String", "android.webkit.ValueCallback")
              .call(wv, js, ValueCb.$new());
          } catch (e) {
            pendingJs = null;
            reject(String(e));
          }
        });
      });
    });
  });
}

function installLogHook() {
  if (hooked) return "already";
  Java.perform(function () {
    try {
      var LSM = Java.use("com.dawoer.npullm.LlamaServerManager");
      LSM.logLine.implementation = function (s) {
        if (s && s.indexOf("[cmd]") === 0) {
          CMD.push(s);
          send({ t: "cmd", s: s });
        }
        return this.logLine(s);
      };
      hooked = true;
    } catch (e) {
      send({ t: "hook-error", e: String(e) });
    }
  });
  return "ok";
}

rpc.exports = {
  evalJs: evalJs,
  installLogHook: installLogHook,
  getCmd: function () { return CMD.join("\n"); },
  // current page + key DOM ids
  pageState: function () {
    return evalJs("(function(){var a=document.querySelector('.page.active');" +
      "return JSON.stringify({active:a?a.id:null," +
      "btnSpeedTest:!!document.getElementById('btnSpeedTest')," +
      "speedResults:!!document.getElementById('speedResults')," +
      "wsState:(document.getElementById('wsState2')||{}).textContent||null," +
      "engineRows:!!document.getElementById('engineRows')});})()");
  },
  // Arm the real speed-test button + a JS-thread jitter sampler. Must be
  // followed by a read after a fixed wait (readSpeedProbe). A synchronous block
  // on the JS bridge thread delays the setInterval callback -> a large gap.
  armSpeedProbe: function () {
    return evalJs("(function(){window.__gaps=[];window.__last=performance.now();" +
      "window.__spT0=performance.now();" +
      "window.__spIv=setInterval(function(){var n=performance.now();" +
      "window.__gaps.push(n-window.__last);window.__last=n;},40);" +
      "var btn=document.getElementById('btnSpeedTest');var clicked=!!btn;if(btn)btn.click();" +
      "return JSON.stringify({clicked:clicked});})()");
  },
  readSpeedProbe: function () {
    return evalJs("(function(){var g=window.__gaps||[],mx=0,s=0,i;" +
      "for(i=0;i<g.length;i++){if(g[i]>mx)mx=g[i];s+=g[i];}" +
      "clearInterval(window.__spIv);" +
      "var el=document.getElementById('speedResults');" +
      "return JSON.stringify({maxGap:mx,avgGap:g.length?(s/g.length):0,samples:g.length," +
      "elapsed:Math.round(performance.now()-(window.__spT0||performance.now()))," +
      "results:el?el.textContent:null});})()");
  },
  // wall time of a synchronous bridge("wsSpeedTest") round-trip (JS-visible)
  bridgeCall: function () {
    return evalJs("(function(){var t0=performance.now(),r=null;" +
      "try{r=bridge('wsSpeedTest')}catch(e){r='err:'+e}" +
      "return JSON.stringify({rt:Math.round(performance.now()-t0),ret:String(r)});})()");
  },
  // drive the app to a page via its tab / gotoPage
  gotoPage: function (page) {
    return evalJs("(function(){try{if(typeof gotoPage==='function'){gotoPage('" + page + "');}}catch(e){}" +
      "var a=document.querySelector('.page.active');" +
      "return JSON.stringify({active:a?a.id:null});})()");
  },
};
