// Drone NDVI teardown · the one parameter block. Everything the geometry, the flight and the labels need comes from here.
// Units: metres, seconds, degrees unless named otherwise.
// Each constant carries a tag:  [src] from a source   [typ] typical   [asm] assumed here
// The airframe is identified from the user's photo (white quadcopter, red stripes on the front arms, no camera gimbal):
// a DJI Phantom 2. The payload parts are typical choices for what the project text says: two cameras, two Raspberry Pis,
// a battery pack and a 3D-printed case, on a $1000 budget.

export const SOURCES = [
  {k: 'Vegetation height', tag: 'asm', v: 'up to 0.9 m, worked out from the NDVI map (healthier = taller); the take-off spot kept flat', s: 'illustrative, not measured: the team’s measured 3D structure was their Agisoft model'},
  {k: 'Airframe', tag: 'src', v: 'DJI Phantom 2: 350 mm diagonal, 1000 g with battery and props, take-off ≤ 1300 g, 5200 mAh 11.1 V 3S LiPo, ≈ 25 min hover, 9-inch self-tightening props', s: 'dji.com/phantom-2 specifications; iFixit DJI Phantom 2'},
  {k: 'Propeller', tag: 'typ', v: '9.4 × 4.3 in (DJI 9443)', s: 'the Phantom 2 stock propeller; designation not confirmed by the sources above'},
  {k: 'Motor', tag: 'typ', v: '2212, 920 KV', s: 'the Phantom 2 stock motor; typical'},
  {k: 'Cameras', tag: 'src', v: 'Raspberry Pi Camera v2 and Pi NoIR v2: Sony IMX219, 3280 × 2464, 1.12 µm pixels, 3.04 mm focal length, 62.2° × 48.8°', s: 'raspberrypi.com camera documentation'},
  {k: 'Which cameras', tag: 'asm', v: 'one Pi Camera v2 (RGB) and one Pi NoIR v2 with a blue filter', s: 'assumed: the project text says two cameras, RGB and IR'},
  {k: 'Computers', tag: 'asm', v: 'two Raspberry Pi 3 B+ (85 × 56 mm, ≈ 50 g each)', s: 'assumed model; the project text says two Raspberry Pi units'},
  {k: 'Power', tag: 'asm', v: 'one USB power bank (≈ 100 × 65 × 22 mm)', s: 'assumed; the project text says a battery pack'},
  {k: 'Survey altitude', tag: 'asm', v: '30 m', s: 'assumed (typical for small-plot NDVI work)'},
  {k: 'Survey speed', tag: 'asm', v: '5 m/s', s: 'assumed (typical for photogrammetry at this altitude)'},
  {k: 'Overlap', tag: 'typ', v: '75 % forward, 65 % side', s: 'typical for structure-from-motion mapping'},
  {k: 'NDVI', tag: 'src', v: 'NDVI = (NIR − Red) / (NIR + Red)', s: 'the definition; with a NoIR camera and a blue filter the red channel records mostly NIR and the blue channel the visible band, so NDVI is commonly taken as (R − B)/(R + B) (Public Lab infragram practice)'},
  {k: 'Field', tag: 'asm', v: '80 × 50 m, the user’s orthophoto and NDVI map laid over it', s: 'the real images; their ground size is assumed'},
  {k: 'Time', tag: 'asm', v: 'the flight plays 3 × faster than real time', s: 'so the whole survey fits a 40 s loop'},
];

// ------------------------------------------------------------------------------------------------ airframe (Phantom 2)
export const DIAG = 0.35;            // motor-to-motor diagonal [src]
export const ARM_R = DIAG / 2;       // centre to motor
export const PROP_D = 0.239;         // 9.4 in [typ]
export const BODY_W = 0.205;         // the shell's central body across [asm, to the photo]
export const BODY_H = 0.078;
export const GEAR_H = 0.115;         // from the shell's underside to the ground [asm, to the photo]
export const GEAR_SPAN = 0.205;      // between the two skids [asm]
export const MASS = 1.0;             // kg with battery and props [src]
export const TOW = 1.3;              // max take-off weight, kg [src]

// ------------------------------------------------------------------------------------------------ payload
export const PI = {w: 0.085, d: 0.056, t: 0.0016};          // Raspberry Pi board [src]
export const CAM = {w: 0.025, d: 0.0239, lens: 0.0085};      // Pi Camera v2 board and lens block [src]
export const BANK = {w: 0.100, d: 0.065, t: 0.022};          // power bank [asm]
export const BOX = {w: 0.118, d: 0.082, h: 0.062};           // the printed case [asm, to the photo]

// ------------------------------------------------------------------------------------------------ optics (IMX219)
export const SENSOR = {px: 3280, py: 2464, pitch: 1.12e-6, f: 3.04e-3, fovX: 62.2, fovY: 48.8};

// ------------------------------------------------------------------------------------------------ the survey
export const ALT = 30;               // survey altitude [asm]
export const SPEED = 5;              // m/s [asm]
export const FWD_OVERLAP = 0.75;     // [typ]
export const SIDE_OVERLAP = 0.65;    // [typ]
export const FIELD = {w: 80, h: 50}; // ground size of the orthophoto [asm]
export const HOME = {x: -34, z: 21}; // take-off point, in the field's corner
export const K = 3;                  // story time runs 3 × real time [asm]
export const CLIMB = 3;              // m/s
export const DESCENT = 2;            // m/s

// ------------------------------------------------------------------------------------------------ the look
export const C = {
  bg: '#000000', text: '#f3efe6', dim: 'rgba(243,239,230,.66)', mute: 'rgba(243,239,230,.40)', line: 'rgba(243,239,230,.16)', panel: 'rgba(8,8,6,.72)',
  chart: '#a6ba61', flower: '#c7c358', green: '#446147', sky: '#e8f3fb', red: '#a83233',
  shell: '#f2f2ee', grey: '#9aa1a6', metal: '#c9ccd0', pcb: '#2d6a3a', black: '#141414', print: '#ecebe6',
};
