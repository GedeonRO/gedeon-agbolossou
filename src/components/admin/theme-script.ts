import { NAV_KEY, THEME_KEY } from "@/lib/admin/prefs";

// Runs in the page's <head>, before anything is painted: it puts the saved
// theme and sidebar state on <html>, so the page never flashes in the wrong
// one. Anything unexpected in storage gives the defaults.
export const THEME_SCRIPT = `(function(){try{var d=document.documentElement.dataset,s=localStorage;d.theme=s.getItem(${JSON.stringify(
  THEME_KEY,
)})==="light"?"light":"dark";d.nav=s.getItem(${JSON.stringify(NAV_KEY)})==="collapsed"?"collapsed":"open"}catch(e){}})()`;
