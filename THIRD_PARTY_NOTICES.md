# Third-party notices and distribution boundaries

DevilutionX by diasurgical and contributors is source-available under the **Sustainable Use License 1.0** at upstream browser revision [21cf11243ca9cbe111923f277c4ffdbc711b5135](https://github.com/diasurgical/DevilutionX/blob/21cf11243ca9cbe111923f277c4ffdbc711b5135/LICENSE.md). The exact license was checked against the pinned source, and the [full license](web-port/public/DevilutionX-LICENSE.md) is retained. It permits personal/non-commercial and internal business use under its terms and free redistribution for non-commercial purposes; preserve notices, acknowledge modifications, and review the full license for restrictions. It is not an unrestricted OSI-style open-source license. The original input engine, modified engine and modified Emscripten glue retain the applicable license and [notice](web-port/public/classic/NOTICE.txt). Source revision and attribution are in upstream/README.md and that notice. For third-party dependencies of the upstream binary see its README, source and licenses at the same revision. SDL is zlib licensed; the upstream engine uses fonts and icon assets with their separate terms as described by upstream. No engine asset bundle or fonts are redistributed here.

The native dev build was tested historically at [9c2c9388771be059df9e2ffd4c8fae636cd26199](https://github.com/diasurgical/DevilutionX/tree/9c2c9388771be059df9e2ffd4c8fae636cd26199); the 1.5.5 engine is obtained separately. Consult those versions' notices rather than applying the web-port license indiscriminately. The user must own or obtain lawful base game resources separately. Blizzard's retail art, audio, maps, support files and archives must not be published.

| Development dependency | Notice / license reference |
|---|---|
| WABT | [Apache-2.0](https://github.com/WebAssembly/wabt) |
| Emscripten | [Upstream license notices](https://github.com/emscripten-core/emscripten) |
| mopaq 1.6.3 and fflate | MIT per pinned package lock; see package distributions |
| StormLib (independent archive reader used for verification) | [MIT](https://github.com/ladislav-zezula/StormLib) |
| FFmpeg | [License depends on build configuration](https://ffmpeg.org/legal.html), user installs separately |
| Pillow, NumPy, SciPy, sharp, polib | See respective package licenses; dependencies are installed separately |

Original legacy music and compose.py are [CC0](local-devilutionx/MUSIC-LICENSE.md). The later browser source references FreePats, VSCO 2 CE, Meta Open Sound and Oculus Audio Pack 01. See [audio credits and source terms](web-port/engine/audio/README.md), including CC BY attribution required for foley derivatives. Do not redistribute samples without checking grants. Original app artwork is screened and owner-authorized for this repository; no new blanket license is asserted. See [provenance](docs/assets/provenance.md).

The new synthetic examples contain independently generated art and audio for local educational testing; they do not confer rights to other game resources. Do not copy example data into a retail archive. Public history audit and validation limitations are documented in [validation](docs/validation.md). This is engineering documentation, not legal advice.
