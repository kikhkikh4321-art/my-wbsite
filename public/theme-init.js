try {
  if (localStorage.getItem('mizan_nutrition_theme_v1') === 'dark') {
    document.documentElement.classList.add('dark');
  }
} catch (e) {}
