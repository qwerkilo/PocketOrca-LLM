// frida agent: quick DOM reachability probe for the fork gadget build.
var g = {};
var out = [];

function evalJs(js) {
  return new Promise(function (resolve) {
    Java.perform(function () {
      Java.choose("android.webkit.WebView", {
        onMatch: function (wv) {
          wv.evaluateJavascript(js, function (r) { resolve(r); });
        },
        onComplete: function () {},
      });
    });
  });
}

rpc.exports = {
  // returns JSON: typeofs + which page is active + search-engine DOM state
  dom: function () {
    return evalJs("JSON.stringify({url:location.href," +
      "gotoPage:typeof gotoPage,wsSpeedTest:typeof wsSpeedTest,bridge:typeof bridge," +
      "active:document.querySelector('.page.active')?(document.querySelector('.page.active').id||'?'):null," +
      "btnSpeedTest:!!document.getElementById('btnSpeedTest')," +
      "engineRows:!!document.getElementById('engineRows')," +
      "speedResults:!!document.getElementById('speedResults')," +
      "wsState:(document.getElementById('wsState2')||{}).textContent||null," +
      "title:document.title})");
  },
  // call gotoPage then re-check
  goto: function (page) {
    return evalJs("gotoPage && gotoPage('" + page + "'); " +
      "JSON.stringify({active:document.querySelector('.page.active')?(document.querySelector('.page.active').id||'?'):null," +
      "btnSpeedTest:!!document.getElementById('btnSpeedTest')," +
      "speedResults:!!document.getElementById('speedResults')})");
  },
};
