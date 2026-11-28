import { describe, expect, it } from 'vitest';
import { catalog } from '../config';
import type { MapData } from '../core/contracts';
import { buyRoad, createGame, defaultConfig } from '../engine';
import { assessPlacement, isUnlocked, occupiedMap } from './build';

function fixture() {
  const map:MapData={width:8,height:8,tiles:Array(64).fill('grass'),initialRoads:[{cell:{x:1,y:3},type:'carrer',bikeLane:false}],
    initialItems:[],initialBuildings:[],landmarks:[],districts:[],riverPath:[]};
  map.tiles[3*8+3]='water';
  const state=createGame(map);state.money=5000;
  return {map,state};
}
const road=catalog.find(item=>item.id==='carrer')!;
const bench=catalog.find(item=>item.id==='bench')!;
const park=catalog.find(item=>item.id==='small_park')!;

describe('game placement boundary',()=>{
  it('requires a road beside items and validates their entire footprint',()=>{
    const {map,state}=fixture();
    // Benches are street furniture: on the street's sidewalk (road at 1,3), never on land.
    expect(assessPlacement(map,state,bench,[{x:1,y:3}],catalog).reason).toBeNull();
    expect(assessPlacement(map,state,bench,[{x:1,y:3}],catalog).spots[0].side).toBeDefined();
    expect(assessPlacement(map,state,bench,[{x:6,y:6}],catalog).reason).toContain('vorera');
    const fountain=catalog.find(item=>item.id==='fountain')!;
    state.milestone='capital';
    expect(assessPlacement(map,state,fountain,[{x:1,y:2}],catalog).reason).toBeNull();
    expect(assessPlacement(map,state,fountain,[{x:6,y:6}],catalog).reason).toContain("al costat d'un carrer");
    expect(assessPlacement(map,state,park,[{x:7,y:7}],catalog).preview.valid).toBe(false);
    expect(assessPlacement(map,state,park,[{x:0,y:1}],catalog).preview.cells).toHaveLength(4);
  });
  it('blocks roads through existing buildings and item footprints without changing terrain',()=>{
    const {map,state}=fixture();
    state.items.push({uid:'park',itemId:'small_park',cell:{x:2,y:4}});
    state.buildings.push({uid:'house',cell:{x:4,y:4},zone:'residential',density:1,residents:2,jobs:0,occupancy:1,satisfaction:60});
    const original=structuredClone(map);
    expect(assessPlacement(map,state,road,[{x:3,y:5}],catalog).preview.valid).toBe(false);
    expect(assessPlacement(map,state,road,[{x:4,y:4}],catalog).preview.valid).toBe(false);
    expect(occupiedMap(map,state,catalog).tiles[3*8+1]).toBe('road');
    expect(map).toEqual(original);
  });
  it('allows two street-furniture items per road cell, one per sidewalk',()=>{
    const {map,state}=fixture();
    const first=assessPlacement(map,state,bench,[{x:1,y:3}],catalog).spots[0];
    state.items.push({uid:'seat',itemId:'bench',cell:first.cell,side:first.side});
    const second=assessPlacement(map,state,bench,[{x:1,y:3}],catalog).spots[0];
    expect(second.side).not.toBe(first.side);
    state.items.push({uid:'bin',itemId:'bin',cell:second.cell,side:second.side});
    expect(assessPlacement(map,state,bench,[{x:1,y:3}],catalog).reason).toContain('plena');
  });
  it('checks milestone locks and money before confirmation',()=>{
    const {map,state}=fixture();state.money=10;
    expect(assessPlacement(map,state,bench,[{x:1,y:3}],catalog).reason).toContain('diners');
    expect(assessPlacement(map,state,catalog.find(i=>i.id==='terrace')!,[{x:1,y:2}],catalog).reason).toContain('desbloquejat');
    expect(isUnlocked('vila','poble')).toBe(false);
    expect(isUnlocked('vila','ciutat_petita')).toBe(true);
  });
  it('requires bridge unlocks, counts water at catalog price and existing roads for free',()=>{
    const {map,state}=fixture();const cells=[{x:1,y:3},{x:2,y:3},{x:3,y:3},{x:4,y:3}];
    expect(assessPlacement(map,state,road,cells,catalog).reason).toContain('ponts');
    state.milestone='ciutat_petita';
    const placement=assessPlacement(map,state,road,cells,catalog);
    expect(placement.preview.valid).toBe(true);
    expect(placement.preview.cost).toBe(1540);
    expect(placement.bridgeCells).toEqual([{x:3,y:3}]);
    state.money=1539;
    expect(assessPlacement(map,state,road,cells,catalog).reason).toContain('diners');
  });
});

describe('bridge purchasing regression',()=>{
  it('charges bridge cells instead of the street rate, once per new cell',()=>{
    const {state}=fixture();
    const cells=[{x:1,y:3},{x:2,y:3},{x:3,y:3},{x:3,y:3},{x:4,y:3}];
    const bought=buyRoad(state,'carrer',cells,defaultConfig,[{x:3,y:3},{x:3,y:3}]);
    expect(bought).toHaveLength(3);
    expect(state.money).toBe(3460);
    expect(state.decisions).toHaveLength(1);
    expect(buyRoad(state,'carrer',cells,defaultConfig,[{x:3,y:3}])).toBeNull();
    expect(state.money).toBe(3460);
  });
  it('does not partly buy a crossing when the bridge cannot be afforded',()=>{
    const {state}=fixture();state.money=1519;const original=structuredClone(state);
    expect(buyRoad(state,'carrer',[{x:2,y:3},{x:3,y:3}],defaultConfig,[{x:3,y:3}])).toBeNull();
    expect(state).toEqual(original);
  });
  it('preserves street-only pricing without the optional argument',()=>{
    const {state}=fixture();
    expect(buyRoad(state,'carrer',[{x:2,y:3},{x:4,y:3}])).toHaveLength(2);
    expect(state.money).toBe(4960);
  });
  it('does not charge for a bridge already present or bridge cells outside the new road',()=>{
    const {state}=fixture();
    expect(buyRoad(state,'carrer',[{x:1,y:3},{x:2,y:3}],defaultConfig,[{x:1,y:3},{x:7,y:7}])).toHaveLength(1);
    expect(state.money).toBe(4980);
  });
  it('allows only one of each monument (task 016)',()=>{
    const {map,state}=fixture();
    state.milestone='ciutat';state.money=1e5;
    const bridge=catalog.find(item=>item.id==='pont_vell')!;
    expect(assessPlacement(map,state,bridge,[{x:1,y:2}],catalog).reason).toBeNull();
    state.items.push({uid:'m1',itemId:'pont_vell',cell:{x:1,y:4}});
    expect(assessPlacement(map,state,bridge,[{x:1,y:2}],catalog).reason).toContain('monument');
  });
});
