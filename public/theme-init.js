try {
  var saved = localStorage.getItem('mizan_nutrition_theme_v1');
  if (saved !== 'light') {
    document.documentElement.classList.add('dark');
  }
} catch (e) {
  document.documentElement.classList.add('dark');
}
