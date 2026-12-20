# Sound Factory FX Lab
Independent browser FX collection copied from the approved Drone Machine DM1649 RC196B FXP10 Graphite Rack build. Drone Machine remains unchanged.

## Run locally
Serve this directory over HTTP (e.g. `python -m http.server 8080`) and open http://localhost:8080. Open the rack, load a local audio file, play the loop, and enable effects to audition them. The demo has reduced output gain for safety and saves its own rack state locally. HTTPS or localhost is required for AudioWorklet.

## Integration
`index.html` shows script load order. For an audio host, use its existing AudioContext:
```js
const rack = await SoundFactoryFXLab.create(studioAudioContext, {
  state: savedFxState,
  onState: state => { /* persist state */ }
});
source.connect(rack.input);
rack.output.connect(destination);
rack.setEffect(0, 'MULTI-DELAY');
const snapshot = rack.getState();
// rack.setState(snapshot); rack.dispose();
```
The factory returns input/output AudioNodes; the controller offers existing slot selection, parameter changes, bypass, reorder, gesture actions and meters. One four-slot serial insert rack per factory call. The original visual editor uses a single host bridge per document (see demo); multiple rack GUIs in one document require an explicit editor-selection adapter. The Studios should use the existing shared context, not a cross-origin iframe as an audio connection. For this initial copy, keep scripts, worklets, assets and faceplates at their directory-relative paths; importing into a different page root requires resolving those URLs. No Drone Machine transport, instruments, tape session or AUX routing is needed or included in the demo.

## Source
All 17 existing algorithm IDs and processing definitions, 16 approved V14 runtime faceplates, the original legacy Tape Saturation editor, host gesture engine, graphite rack, and required runtime assets. The two legacy DSP functions were extracted into `sf-fx-legacy.js`; the original DSP and editor source files are copied rather than redesigned. The preview-only mock panels are excluded. This is a separate development baseline, not a live synchronization mechanism with Drone Machine.

Original third-party notices are retained for Dattorro and Orbitron. No new license for the Sound Factory source is granted by this import. Audio assets are copied from the approved build; their original licensing/provenance was not independently verified.

## Validation
Run `node --test tests/unit/*.test.js`. Automated tests cover bindings, gesture behavior and DSP component regressions. Real-time Windows listening, actual rack geometry and 3D Studio wiring remain acceptance tasks.
