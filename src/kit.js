/* ---------- v85 WHEELIE LIFE: the player's electric dirt bike (internal id 'in11'). Never in traffic (weight 0).
   This is the kit body (parked copies, the garage silhouette, friends' views); the bike you ride is one of the detailed models in actors/bikes.js ---------- */
VT.push({ id: 'in11', w: 0, len: 1.6, wid: 0.72, mass: 120, kind: 'car', h: 1.55, bike: true });
DRV.in11 = { bike: true, lean: 0.6, sz: -0.04, sy: 0.78, dash: 0.972, dz: 0.21, rz: -0.55, roofY: 1.52, ws: [0.5, 1.1, 0.7, 0.95], dr: [0.25, -0.25], x0: 0, bar: 0.31, dy0: 0.4 };
VEH_X.in11 = function (t, A) {
  var W = A.W, B = A.body, TRM = A.trim, R = A.roofL;
  var BK = function () { return [0.06, 0.065, 0.075]; }, GM = function () { return [0.16, 0.17, 0.19]; }, WH = function () { return [0.94, 0.95, 0.96]; }, AL = function () { return [0.72, 0.74, 0.77]; };
  B.push({ geo: vExtrude([[0.31, 0.875], [0.27, 0.6], [0.16, 0.5], [-0.02, 0.5], [-0.08, 0.6], [-0.03, 0.74], [0.08, 0.776], [0.22, 0.83]], 0.28), col: W });     // shrouds
  B.push({ geo: vExtrude([[-0.02, 0.705], [-0.12, 0.6], [-0.27, 0.618], [-0.56, 0.69], [-0.88, 0.786], [-0.915, 0.8], [-0.87, 0.812], [-0.52, 0.75], [-0.1, 0.735]], 0.2), col: W });   // tail
  B.push({ geo: vExtrude([[0.43, 0.58], [0.47, 0.6], [0.45, 0.71], [0.355, 0.93], [0.33, 0.95], [0.315, 0.93], [0.405, 0.69]], 0.2), col: W });                    // number plate
  B.push({ geo: vBox(0.15, 0.02, 0.52, 0, 0.63, 0.6), col: W });                                                                                                  // front fender
  TRM.push({ geo: vExtrude([[-0.07, 0.642], [-0.875, 0.794], [-0.87, 0.778], [-0.11, 0.616]], 0.21), col: WH });                                                  // white stripe
  TRM.push({ geo: vExtrude([[0.17, 0.79], [0.12, 0.725], [-0.1, 0.705], [-0.5, 0.71], [-0.54, 0.742], [-0.46, 0.752], [-0.1, 0.758], [0.07, 0.768]], 0.22), col: BK });   // seat
  TRM.push({ geo: vExtrude([[0.215, 0.6], [0.2, 0.3], [-0.12, 0.27], [-0.17, 0.42], [-0.1, 0.62]], 0.21), col: GM });                                           // battery box
  TRM.push({ geo: vBox(0.18, 0.01, 0.38, 0, 0.206, 0.02), col: AL });                                                                                               // skid plate
  TRM.push({ geo: vTube(0, 0.36, -0.13, 0, 0.235, -0.55, 0.03), col: BK });                                                                                        // swingarm
  TRM.push({ geo: vTube(0, 0.335, -0.27, 0, 0.64, -0.155, 0.03), col: GM });                                                                                       // shock
  [-1, 1].forEach(function (sg) {
    TRM.push({ geo: vTube(sg * 0.073, 0.875, 0.265, sg * 0.073, 0.26, 0.55, 0.025), col: BK });                                                                     // fork legs
    TRM.push({ geo: vTube(sg * 0.37, 0.972, 0.198, sg * 0.05, 0.952, 0.238, 0.012), col: BK });                                                                     // bars
    TRM.push({ geo: vBox(0.095, 0.016, 0.045, sg * 0.165, 0.33, -0.065), col: BK });                                                                                // pegs
  });
  R.push({ geo: vBox(0.11, 0.08, 0.075, 0, 0.985, 0.33), col: function () { return [1, 0.97, 0.88]; } });                                                           // the square LED lamp
  vProf([[[-0.915, 0.8], [-0.52, 0.75], [0.07, 0.768], [0.31, 0.875], [0.33, 0.95], [0.47, 0.6], [0.85, 0.54], [0.4, 0.5], [0.2, 0.3], [-0.12, 0.27], [-0.56, 0.69]], [[0.29, 0.95], [0.37, 0.95], [0.37, 1.02], [0.29, 1.02]]]);
  return bikeWheels(A, [-0.55, 0.55], 0.24, 0.08);
};
