/* The parts of PixiJS the HD renderer uses. Importing only these (instead of the whole library)
   keeps the download small. Add a name here when the renderer starts using something new. */
import 'pixi.js/browser';               // registers the WebGL / WebGPU renderers and browser adapter
export { Application, Container, Sprite, Texture, Rectangle, Mesh, MeshGeometry, Shader } from 'pixi.js';
