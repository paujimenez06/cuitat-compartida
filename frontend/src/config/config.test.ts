import { describe, expect, it } from 'vitest';
import { catalog, colectivos, protagonists, scriptedConflicts, milestones, policies, balance } from './index';
import { COLECTIVOS } from '../core/contracts';

describe('initial configuration', () => {
  it('has unique catalog IDs and complete source data', () => {
    expect(new Set(catalog.map(item => item.id)).size).toBe(catalog.length);
    expect(catalog).toHaveLength(39) // task 037: + semafor; Lleida: + semafor_sonor, rotonda, centre_medic, sala_esdeveniments;
    // Task 016: four monuments in their own tab (Gardeny is already on the map), realistic sizes, three park sizes.
    const monuments = catalog.filter(item => item.category === 'monuments');
    expect(monuments.map(item => item.id).sort()).toEqual(['auditori', 'mercat_del_pla', 'paeria', 'pont_vell']);
    expect(monuments.every(item => item.landmark && item.description)).toBe(true);
    const size = (id: string) => catalog.find(item => item.id === id)!.size;
    expect([size('school'), size('event_stage'), size('park'), size('big_park')]).toEqual([
      { width: 3, height: 2 }, { width: 3, height: 3 }, { width: 3, height: 3 }, { width: 4, height: 4 }]);
    expect(policies).toHaveLength(11);
    expect(protagonists).toHaveLength(8);
    expect(milestones).toHaveLength(5);
    expect(colectivos.map(group => group.id)).toEqual([...COLECTIVOS]);
  });
  it('uses existing groups, protagonists and milestones', () => {
    const groups = new Set(colectivos.map(group => group.id));
    const people = new Set(protagonists.map(person => person.id));
    const stages = new Set(milestones.map(stage => stage.id));
    for (const person of protagonists) {
      for (const group of person.groupIds) expect(groups.has(group)).toBe(true);
      expect(stages.has(person.unlockMilestone)).toBe(true);
    }
    for (const conflict of scriptedConflicts) {
      for (const id of conflict.protagonistIds) expect(people.has(id)).toBe(true);
      for (const id of conflict.groupIds) expect(groups.has(id)).toBe(true);
    }
    for (const entry of [...catalog, ...policies]) expect(stages.has(entry.unlockMilestone)).toBe(true);
  });
  it('provides four distinct options, including assembly and inaction, for each conflict', () => {
    expect(scriptedConflicts).toHaveLength(6);
    for (const conflict of scriptedConflicts) {
      expect(conflict.options).toHaveLength(4);
      expect(new Set(conflict.options.map(option => option.id)).size).toBe(4);
      expect(conflict.options.some(option => option.text === 'Convocar una assemblea veïnal')).toBe(true);
      expect(conflict.options.some(option => option.text === 'No fer res')).toBe(true);
    }
  });
  it('keeps GDD timing and assembly effects inside the accumulated AI limit', () => {
    expect(balance.time.daySeconds).toBe(240);
    expect(balance.economy.initialMoney).toBe(5000);
    expect(balance.assembly.consensusMaximum).toBeLessThanOrEqual(balance.ai.maximumModifier);
    expect(balance.ai.minimumModifier).toBe(-15);
  });
});
