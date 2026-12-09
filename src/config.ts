// Settings you are most likely to tweak. Everything else lives in main.ts.

export const CONFIG = {
  // The file exported from Blender (File > Export > glTF 2.0 > glTF Binary).
  modelUrl: `${import.meta.env.BASE_URL}models/room.glb`,

  // Object name in Blender  ->  HTML element shown on it, and its size in CSS pixels.
  // width / height must match the screen's shape in Blender (1280x720 = 16:9).
  screens: {
    Screen_Monitor: { element: '#scr-monitor', width: 1280, height: 720, hint: 'Open my work' },
    Screen_Laptop: { element: '#scr-laptop', width: 1024, height: 665, hint: 'Say hi' },
  },

  // Typing sound: thock | clicky | typewriter | laptop | creamy | tactile.
  // Listen to them at /sound-lab.html while `npm run dev` is running.
  keySound: 'thock' as 'thock' | 'clicky' | 'typewriter' | 'laptop' | 'creamy' | 'tactile',

  // Which screen the Enter key opens from the wide shot.
  enterOpens: 'Screen_Monitor',

  camera: {
    fov: 28,                      // vertical field of view in degrees
    direction: [-0.62, 0.58, 1] as [number, number, number], // wide shot looks from front-left, above the desk
    fit: 1.1,                     // bigger = more empty space around the desk
    sway: [0.32, 0.18] as [number, number], // how far the camera drifts with the mouse (x, y)
    zoomFill: 0.84,               // share of the view a screen fills when zoomed in
    zoomSeconds: 1.5,
  },

  // Real-time lighting. When you bake lighting in Blender later, lower these.
  lights: {
    exposure: 1.0,
    environment: 0.45,
    hemisphere: 1.3,
    key: 3.2,
    fill: 0.9,
    night: 0.32,                  // room lights are multiplied by this at night (7pm–6am)
  },

  // The Blender object named "Floor" becomes invisible and only shows shadows.
  shadowOpacity: 0.2,
};
