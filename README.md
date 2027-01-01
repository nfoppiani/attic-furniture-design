# Library and wardrobe beside a sliding door

Parametric, press-fit furniture for the two niches beside a sliding door, cut from flat sheets on a laser cutter: a library on the left, and a low wardrobe with a clothes rail on the right. The page and all user-facing texts are in Italian.

## Use it

```bash
uv sync                               # create .venv and install everything
uv run alcove build params/wood.json  # or cardboard.json
uv run pytest -n 4
```

Results go to `out/<name>/`:

| File | Purpose |
|---|---|
| `index.html` | The page for friends and family: choose, look in 3D, send the design. Full-size builds only |
| `officina.html` | The same design tool for whoever builds the furniture, with joints, drawings, cutting files and the quote request. Full-size builds only |
| `preventivo*.zip` | Cutting files and request text for a laser cutting service, with a layer per cutting step or a single one |
| `disegni.html` | Dimensioned A3 drawings and a measuring sheet, ready to print |
| `library.step` | Assembly for FreeCAD or other CAD software |
| `sheet-*.dxf`, `sheet-*.svg` | Cutting files, with kerf compensation |
| `fit-test-*.dxf`, `.svg` | Small test piece to find the right press fit |
| `parts.csv` | Parts list |

The page opens on the **design**: five numbered choices and the 3D view: the furniture in the order of the room (library, sides of the door, wardrobe, beside the bed), then the colour and the finish of the cut edges, which apply to everything. Each choice shows what is chosen now; opening it shows the alternatives with pictures, what the chosen one means, and its sizes with their limits. A three-step **guide** appears on the first visit and can be reopened from the header. In plywood the cut edges show the layers: they can be sanded, left darkened by the laser, or covered. Colour and edges only change the picture. The remaining sizes are under **Altre misure**. The design stays in the browser between visits.

**Manda il tuo design** makes a link that holds the choices, a name and a comment after the `#`, so nothing is stored on a server. Opening the link shows that design. Values from a link are checked: unknown or out-of-range ones are ignored, and room measurements are never taken from it.

**The workshop page** (`officina.html`) comes from the same template and adds checks, construction details, joints and parts, dimensioned drawings, cutting sheets and the quote request. **Apri un design** opens a link received from a friend, or a project file. Run `alcove build` on a saved project file to get the matching CAD model.

Both pages are self-contained and work offline. GitHub Actions tests every push to `main` and publishes them: [for friends](https://nfoppiani.github.io/attic-furniture-design/), [workshop](https://nfoppiani.github.io/attic-furniture-design/officina.html). They ask search engines not to index them.

## How the design works

Both pieces use the same press-fit carcass (`buildCarcass`). The wardrobe is two carcasses side by side, mirrored so that both open ends face the door.

- **Fixed shelves** have tabs pressed through the side panels.
- **Movable shelves** rest on removable clips. A nib on each clip locks into the shelf, so no tools are needed. Moving a shelf never changes any cut part.
- **Open end shelves** (rounded or triangular) leave room around the door. Two tabs hold them in the side panel, and a back post that stands on the floor carries the other end. Shelf and post are half-lapped, and the back wall is too close for the post to come off.
- **Beams** stand on edge under the shelves, which allows thin wood. The back beams of the fixed shelves are deeper and act as bracing in place of a back panel.
- **Side panels** have openings to save wood, except towards the door. Small parts are cut from the waste. Panels longer than the laser bed are spliced with dovetails.
- **Zoccoletto (skirting board):** side panels and posts stand on the floor and are cut out around it. The panel against a side wall stops above it, and a foot next to it carries the load.
- **Plinths** are tabbed into the side panels and cross the foot with half-depth slots.
- **Side wall screws** sit in the middle of the wall's depth, because a plug near the corner would break the concrete.
- **Library fixings:** left wall and ceiling only. The back wall hides the sliding door, so nothing is fixed to it.
- **Wardrobe fixings:** right wall, and the back wall through the top back beams. Spacers fill the gap behind the beams, so that the screws do not bend them.
- **Wardrobe doors** (optional) are real cut parts. Hinged doors turn on wooden tabs in round holes and close against small stops that hold the magnets. Shelves behind them can only be moved after lifting one door out. Sliding doors run in slots, and take more depth.
- **Tall cabinet** (optional, chosen in `params/`) is a third carcass standing on the low wardrobe, with two large doors around the clothes rail. Its top stays below the lowest point of the sloping ceiling, so the doors are rectangles, and a fascia cut to the ceiling line closes the space above. Mount the fascia after hanging the doors. The longest parts need a laser bed of about 122 × 61 cm.
- **Clothes rail:** a bought tube with its own brackets. Hangers hang at an angle because the rail is close to the wall.

## Measurements

Niche widths and depths are measured from the face of the zoccoletto. The model adds its thickness back above it. Values that are still estimates are marked "da misurare" in the page.

Attic walls are never straight, so the furniture sits against its side wall and leaves all the width tolerance next to the door frame (`door_gap`). Feet touch the floor only at their ends. The page lists how much error each direction can take.

## From cardboard to wood

1. Build `params/cardboard.json`: 3 mm board at 1:3, equivalent to 9 mm wood. If your board has a different thickness, set `scale = board thickness / wood thickness`.
2. Cut the fit test in the real wood. Slots are marked with 1 to 7 dots, for interferences of -0.2, -0.1, 0, 0.1, 0.2, 0.3 and 0.4 mm.
3. Set `press_fit` to the value of the slot that needs firm hand pressure or light mallet taps.
4. Cut one shelf corner with a clip before cutting everything.

The layers must be cut in the order of their numbers, `1_` to `4_`. Parts nested inside an opening have to be cut before the opening itself.

The sofa, table, rug and lounge wall are only context. Their sizes were estimated from a photo, using the whiteboard and the door frame as references. **Dal salotto** shows the room from where the photo was taken.

## Code

- `model/model.js`: all parameters and geometry. The only place to change the design.
- `model/drawings.js`: the dimensioned drawings, made from the same model.
- `model/joints.js`: the close-ups of the joints and the parts catalogue, cropped from the real parts.
- `viewer/template.html`: the page.
- `src/alcove/`: runs the model from Python and writes the files.
- `params/`: overrides of the default parameters.

The sag figure is a simple beam estimate, and the joints and bracing have not been load-tested.

## Between bed and sofa

`divider` adds stepped shelves, shelves hung on cables or a bedside table as a *study* (`model.study`): plain boards without joints, used to choose the idea and its size. They are not in the cut sheets, parts list, STEP file or totals. `sleep_shift` moves the bed. The window side of the room is drawn from photos (group "Lato finestra"); its faces are only visible from inside.
