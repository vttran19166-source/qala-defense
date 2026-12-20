/* Entry point. Order matters: the error monitor starts first so it also catches start-up errors. */
import './debug/errors';
import './debug/perf';
import './ui/app.js';
import './ui/skin.css';   // one visual language for every screen (after the page's own styles)
import './ui/hub.js';
import './ui/feel.js';
import './ui/admin.js';   // admin panel (only the admin account sees it)     // interactive main menu
