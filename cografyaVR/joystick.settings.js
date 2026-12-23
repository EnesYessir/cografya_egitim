window.GeoAtlasJoystickSettings = Object.freeze({
  deadZone: 0.18,
  panSpeed: 0.35,
  bounds: Object.freeze({
    south: 35.7,
    north: 42.3,
    west: 25.5,
    east: 45
  }),
  zoom: Object.freeze({
    min: 5,
    max: 18,
    step: 1
  }),
  axes: Object.freeze({
    horizontal: 0,
    vertical: 1
  }),
  buttons: Object.freeze({
    zoomIn: 0,
    zoomOut: 1,
    recenter: 2,
    layerPrevious: 4,
    layerNext: 5,
    dpadUp: 12,
    dpadDown: 13,
    dpadLeft: 14,
    dpadRight: 15
  }),
  controlGuide: Object.freeze([
    "Sol çubuk ve yön tuşları: haritayı kaydır.",
    "A / alt düğme (0): yakınlaştır.",
    "B / sağ düğme (1): uzaklaştır.",
    "X / sol düğme (2): görünümü ortala.",
    "L1 / sol üst omuz (4): önceki harita katmanı.",
    "R1 / sağ üst omuz (5): sonraki harita katmanı.",
    "Tuş numaraları standart Gamepad eşlemesidir; kumanda modeline göre farklı olabilir."
  ]),
  layers: Object.freeze([
    Object.freeze({ id: "water", name: "Su kaynakları" }),
    Object.freeze({ id: "transport", name: "Ulaşım" }),
    Object.freeze({ id: "earthquakes", name: "Afet ve deprem" }),
    Object.freeze({ id: "population", name: "Nüfus yoğunluğu" }),
    Object.freeze({ id: "climate", name: "İklim ve bitki örtüsü" }),
    Object.freeze({ id: "soil", name: "Toprak türleri" }),
    Object.freeze({ id: "contours", name: "İzohips" }),
    Object.freeze({ id: "questions", name: "Soru noktaları" })
  ])
});
