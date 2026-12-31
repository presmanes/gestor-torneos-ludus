
export function suite(M, test, assert) {
  test('el motor del prototipo carga y expone sus funciones', () => {
    for (const f of ['computeStandings', 'generateRound', 'solveMatching', 'matchNation', 'parseCSV',
      'validateMissions', 'rollObjectives', 'drawOne', 'drawScenarios', 'awardsSummary', 'importPlayers',
      'archiveTournament', 'mergeHistory', 'histStats', 'bandoDuel', 'diplomaPlan']) {
      assert.equal(typeof M[f], 'function', f);
    }
    assert.equal(M.BYE, '__BYE__');
    assert.ok(Array.isArray(M.NATIONS) && M.NATIONS.length === 39);
  });
}
