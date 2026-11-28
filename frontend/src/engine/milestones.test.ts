import { describe, expect, it } from 'vitest';
import { map, protagonists } from '../config';
import { COLECTIVOS } from '../core/contracts';
import { Engine } from '.';
import { checkMilestone, milestoneProgress } from './milestones';

function withResidents(engine: Engine, residents: number): void {
  engine.state.buildings[0].residents += residents - engine.state.buildings.reduce((s, b) => s + b.residents, 0);
}

describe('milestones (GDD 12)', () => {
  it('needs population and balance between groups to reach Vila', () => {
    const engine = new Engine(structuredClone(map));
    expect(checkMilestone(engine.state, protagonists)).toBeNull();
    withResidents(engine, 200);
    for (const id of COLECTIVOS) engine.state.happiness.byGroup[id] = 60;
    engine.state.happiness.byGroup.joves = 30;
    expect(milestoneProgress(engine.state).blockingGroups).toEqual(['joves']);
    expect(checkMilestone(engine.state, protagonists)).toBeNull();
    engine.state.happiness.byGroup.joves = 40;
    expect(checkMilestone(engine.state, protagonists)).toBe('vila');
    expect(engine.state.milestone).toBe('vila');
    expect(engine.state.protagonists.map(p => p.id)).toContain('josep');
    expect(engine.state.decisions.at(-1)?.kind).toBe('milestone');
  });
  it('advances one milestone at a time and emits milestoneReached', () => {
    const engine = new Engine(structuredClone(map));
    const reached: string[] = [];
    engine.bus.on('milestoneReached', ({ milestone }) => reached.push(milestone));
    withResidents(engine, 600);
    for (const id of COLECTIVOS) engine.state.happiness.byGroup[id] = 80;
    engine.checkMilestone();
    expect(reached).toEqual(['vila']);
    for (const id of COLECTIVOS) engine.state.happiness.byGroup[id] = 80;
    engine.checkMilestone();
    expect(reached).toEqual(['vila', 'ciutat_petita']);
    expect(engine.state.protagonists.map(p => p.id)).toContain('amina');
  });
});
