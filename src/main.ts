/* Entry point. Order matters: the error monitor starts first so it also catches start-up errors. */
import './debug/errors';
import './debug/perf';
import 'virtual:qala-app';
