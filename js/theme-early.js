/* Default = light. Dark only if the visitor explicitly chose it by clicking. Runs before first paint (no flash). */
(function(){try{
  var t=localStorage.getItem('zihad_biodata_theme');
  var dk = t ? t==='dark' : (window.ZarSite && ZarSite.cfg.theme.def==='dark');
  if(!dk){document.body.classList.add('light-theme');}
  var m=document.querySelector('meta[name="theme-color"]');
  if(m){m.setAttribute('content', window.ZarSite ? ZarSite.bgFor(!dk) : (dk ? '#1a1c23' : '#EDE6D6'));}
}catch(e){document.body.classList.add('light-theme');}})();
