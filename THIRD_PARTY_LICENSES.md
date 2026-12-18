# Third-party licenses

Showroom is MIT licensed (see [LICENSE](LICENSE)). It ships or builds on the following third-party work.

## 3D models and lighting

| Assets                                                                                                                                                     | Source                                              | License              | Notice                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------- | ---------------------------------------------------------- |
| Thirty furniture, decor and table models (`models/*.glb`), two HDRIs (`env/*.hdr`) and the floor and wall textures (`textures/floor-*`, `textures/wall-*`) | [Poly Haven](https://polyhaven.com)                 | CC0 1.0              | [licenses/poly-haven-CC0.txt](licenses/poly-haven-CC0.txt) |
| Earth by day and at night (`textures/earth-*.webp`)                                                                                                        | [NASA Visible Earth](https://visibleearth.nasa.gov) | Public domain (NASA) | [licenses/nasa-earth.txt](licenses/nasa-earth.txt)         |

The models were re-encoded with glTF-Transform (meshopt compression, WebP textures) by `scripts/optimize-models.mjs`, which downloads them from the Poly Haven API.

## Live data

The Live globe asks [Open-Meteo](https://open-meteo.com) (CC BY 4.0) for the weather of the city you pick and [wheretheiss.at](https://wheretheiss.at) for the position of the space station. Nothing about the visitor is sent: only the coordinates of the chosen city.

## Bundled into the site

| Project                                                                            | License                   | Notice                                                                                         |
| ---------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------- |
| [three.js](https://threejs.org)                                                    | MIT                       | [licenses/three-MIT.txt](licenses/three-MIT.txt)                                               |
| [Fraunces](https://github.com/undercasetype/Fraunces) (via `@fontsource/fraunces`) | SIL Open Font License 1.1 | [licenses/fraunces-OFL.txt](licenses/fraunces-OFL.txt)                                         |
| [Inter](https://rsms.me/inter/) (via `@fontsource-variable/inter`)                 | SIL Open Font License 1.1 | [licenses/inter-OFL.txt](licenses/inter-OFL.txt)                                               |
| [tectra](https://tectra-ng.com) (`@tectra-ng/*`)                                   | MIT                       | [github.com/kulakovskyi/tectra-ng](https://github.com/kulakovskyi/tectra-ng/blob/main/LICENSE) |
| [Angular](https://angular.dev) (`@angular/*`)                                      | MIT                       | [angular.dev/license](https://angular.dev/license)                                             |
| [RxJS](https://rxjs.dev)                                                           | Apache 2.0                | [github.com/ReactiveX/rxjs](https://github.com/ReactiveX/rxjs/blob/master/LICENSE.txt)         |
| [tslib](https://github.com/microsoft/tslib)                                        | 0BSD                      | [github.com/microsoft/tslib](https://github.com/microsoft/tslib/blob/main/LICENSE.txt)         |

`npm run build` also writes `3rdpartylicenses.txt` with the license text of every JavaScript package in the bundle. It and the files in `licenses/` are published with the site.

## Development tools

Nx, ESLint, Prettier, TypeScript and glTF-Transform build and check the project and are not shipped to visitors.
