(function(){
  var THEME_KEY = "emperor_ui_theme_v1";
  var FONT_KEY = "emperor_ui_font_v1";

  function apply(){
    try {
      var t = localStorage.getItem(THEME_KEY) || "light";
      var f = localStorage.getItem(FONT_KEY) || "normal";
      document.documentElement.classList.toggle("emp-dark", t === "dark");
      document.documentElement.classList.toggle("emp-font-lg", f === "large");
    } catch (_) {}
  }
  apply();

  window.EmpUiPrefs = {
    getTheme: function(){ try { return localStorage.getItem(THEME_KEY) || "light"; } catch(_) { return "light"; } },
    getFont: function(){ try { return localStorage.getItem(FONT_KEY) || "normal"; } catch(_) { return "normal"; } },
    toggleTheme: function(){
      var next = this.getTheme() === "dark" ? "light" : "dark";
      try { localStorage.setItem(THEME_KEY, next); } catch(_) {}
      apply();
      return next;
    },
    toggleFont: function(){
      var next = this.getFont() === "large" ? "normal" : "large";
      try { localStorage.setItem(FONT_KEY, next); } catch(_) {}
      apply();
      return next;
    },
    themeLabel: function(){ return this.getTheme() === "dark" ? "☀️ الوضع الفاتح" : "🌙 الوضع الداكن"; },
    fontLabel: function(){ return this.getFont() === "large" ? "🔤 خط عادي" : "🔤 خط كبير"; }
  };
})();
