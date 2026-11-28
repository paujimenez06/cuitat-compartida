/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { map, scriptedConflicts } from '../../config';
import type { GameState } from '../../core/contracts';
import { EventBus } from '../../core/events';
import { createGame, defaultConfig } from '../../engine';
import { GameUI } from '../GameUI';
import { noticeCount } from '../panels/NoticesPanel';
import type { UIActions } from '../shared';
import { StatusBar } from './StatusBar';

const cleanups:Array<()=>void>=[];
const state=():GameState=>createGame(map,defaultConfig);
const actions=():UIActions=>({speed:vi.fn(),save:vi.fn(),reset:vi.fn(),quality:vi.fn(),cancel:vi.fn(),policy:vi.fn(),mandate:vi.fn(),addBusStop:vi.fn(),createBus:vi.fn(),removeBus:vi.fn(),walk:vi.fn()});
const handlers=()=>({speed:vi.fn(),showTaxes:vi.fn(),showFestival:vi.fn(),happinessOpened:vi.fn(),showMenu:vi.fn(),showNotices:vi.fn(),showMilestones:vi.fn()});
const click=(selector:string)=>{const node=document.querySelector<HTMLButtonElement>(selector)!;expect(node).not.toBeNull();node.click();};
const makeUI=()=>{
  const bus=new EventBus(),acts=actions(),game=state();
  const ui=new GameUI(document.body,bus,defaultConfig.catalog,defaultConfig.policies,acts);
  ui.update(game,{net:3},{},0);cleanups.push(()=>ui.destroy());
  return {ui,bus,acts,game};
};
afterEach(()=>{for(const cleanup of cleanups.splice(0))cleanup();document.body.replaceChildren();vi.unstubAllGlobals();});

describe('status bar task 022',()=>{
  it('removes demand, skip and the long festival chip, and routes its detail buttons',()=>{
    const bus=new EventBus(),callbacks=handlers(),bar=new StatusBar(bus,callbacks,new AbortController().signal);
    cleanups.push(()=>bar.destroy());document.body.append(bar.root);
    const game=state();bar.update(game,{net:5},0,{residential:100,commercial:50,work:20});
    expect(bar.root.querySelector('#demand-bars,.game-demand,.demand-bars,.game-skip,.game-festival')).toBeNull();
    for(const [selector,handler] of [['.game-finances',callbacks.showTaxes],['.game-clock',callbacks.showFestival],['.game-menu-toggle',callbacks.showMenu],['.game-notices',callbacks.showNotices],['.game-milestone',callbacks.showMilestones]] as const){click(selector);expect(handler).toHaveBeenCalledOnce();}
    click('[aria-label="Velocitat ×4"]');expect(callbacks.speed).toHaveBeenCalledWith(4);
  });

  it('counts active conflicts, incidents and unaddressed petitions, excluding feed and addressed petitions',()=>{
    const game=state();
    game.activeConflicts=[scriptedConflicts[0],scriptedConflicts[1]];
    game.incidents=[{id:'litter',type:'litter',cell:{x:1,y:1},description:'Brutícia',responses:[]}];
    game.petitions=[{id:'open',colectivo:'joves',text:'Espai',signatures:20,createdDay:0,addressed:false},{id:'closed',colectivo:'gent_gran',text:'Bancs',signatures:10,createdDay:0,addressed:true}];
    expect(noticeCount(game)).toBe(4);
    const bar=new StatusBar(new EventBus(),handlers(),new AbortController().signal);cleanups.push(()=>bar.destroy());
    bar.update(game,{net:0},0);
    expect(bar.root.querySelector('.game-notice-count')!.textContent).toBe('4');
    expect(bar.root.querySelector('.game-notices')!.getAttribute('aria-label')).toBe('Avisos: 4 pendents');
    game.activeConflicts=[];game.incidents=[];game.petitions[0].addressed=true;bar.update(game,{net:0},1);
    expect(bar.root.querySelector('.game-notice-count')!.textContent).toBe('0');
  });

  it('abbreviates the date at 844px, reacts to resizing and shows the festival only within seven days',()=>{
    vi.stubGlobal('innerWidth',844);
    const game=state();game.time.day=8;
    const bar=new StatusBar(new EventBus(),handlers(),new AbortController().signal);cleanups.push(()=>bar.destroy());
    bar.update(game,{net:0},0);
    expect(bar.root.querySelector('.game-clock')!.textContent).toBe('Dt 9/5 🎉');
    expect(bar.root.querySelector('.game-clock')!.getAttribute('aria-label')).toContain('Matí');
    vi.stubGlobal('innerWidth',1280);window.dispatchEvent(new Event('resize'));
    expect(bar.root.querySelector('.game-clock')!.textContent).toContain('Dimarts, 9 de maig');
    game.time.day=0;bar.update(game,{net:0},1);
    expect(bar.root.querySelector('.game-clock')!.textContent).not.toContain('🎉');
    game.time.day=3;bar.update(game,{net:0},2);
    expect(bar.root.querySelector('.game-clock')!.textContent).toContain('🎉');
  });

  it('uses the real next milestone threshold and handles the final milestone',()=>{
    const game=state();game.milestone='ciutat_petita';game.buildings=[{...game.buildings[0],residents:917}];
    const bar=new StatusBar(new EventBus(),handlers(),new AbortController().signal);cleanups.push(()=>bar.destroy());bar.update(game,{net:0},0);
    expect(bar.root.querySelector('.game-milestone')!.textContent).toBe('Ciutat petita ▸ 917/1.000');
    expect(bar.root.querySelector('progress')!.value).toBeCloseTo(.917);
    game.milestone='capital';bar.update(game,{net:0},1);
    expect(bar.root.querySelector('.game-milestone')!.textContent).toBe('Capital · Màxim');
    expect(bar.root.querySelector('progress')!.value).toBe(1);
  });
});

describe('menu and notices composition task 022',()=>{
  it('opens the eight menu entries through PanelHost with its icon/subtitle and no right-hand tabs',()=>{
    const {ui,acts}=makeUI();
    click('.game-menu-toggle');
    expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('menu');
    expect(document.querySelector('.game-sheet-icon')!.textContent).toBe('☰');
    expect(document.querySelector('.game-sheet-subtitle')!.textContent).toBe('La ciutat, al teu ritme');
    expect(document.querySelectorAll('.game-menu-entry')).toHaveLength(8);
    expect(document.querySelector('.game-panel-tabs')).toBeNull();
    const entries=[...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')];
    entries.find(node=>node.textContent?.includes('Ajustos'))!.click();
    const quality=[...document.querySelectorAll<HTMLButtonElement>('.game-menu-detail button')][0];
    expect(quality.textContent).toBe('Qualitat gràfica: Alta');ui.setQuality(true);expect(quality.textContent).toBe('Qualitat gràfica: Baixa');quality.click();expect(acts.quality).toHaveBeenCalledOnce();
    entries.find(node=>node.textContent?.includes('Ajuda'))!.click();
    expect(document.querySelector('.game-help-keyboard')!.textContent).toContain('Ctrl/Cmd + Z');
    expect(document.querySelector('.game-help-touch')!.textContent).toContain('Pessic');
    const aiHelp=[...document.querySelectorAll<HTMLButtonElement>('.game-menu-detail button')].find(node=>node.textContent==='Com funciona la IA')!;
    aiHelp.click();expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('ai-help');
  });

  it('routes skip, save, reset and progress to existing game actions and panels',()=>{
    const {game,ui,bus,acts}=makeUI(),skip=vi.fn();bus.on('skipToPeriod',skip);
    click('.game-menu-toggle');
    [...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')].find(node=>node.textContent?.includes('Avançar'))!.click();expect(skip).toHaveBeenCalledWith('nit');
    game.time.period='nit';ui.update(game,{net:0},{},2);click('.game-menu-toggle');
    const morning=[...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')].find(node=>node.textContent?.includes('Avançar'))!;expect(morning.textContent).toContain('matí');morning.click();expect(skip).toHaveBeenLastCalledWith('mati');
    click('.game-menu-toggle');[...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')].find(node=>node.textContent?.includes('Desar'))!.click();expect(acts.save).toHaveBeenCalledOnce();
    click('.game-menu-toggle');[...document.querySelectorAll<HTMLButtonElement>('.game-menu-entry')].find(node=>node.textContent?.includes('Partida nova'))!.click();expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('reset');expect(acts.reset).not.toHaveBeenCalled();
    click('.game-menu-toggle');click('.game-menu-progress');expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('milestones');expect(document.querySelector('.game-sheet-icon')!.textContent).toBe('🏘');expect(document.querySelector('.game-sheet-body')!.textContent).toContain('Propera fita: Vila');
  });

  it('refreshes milestone progress and balance blockers while its panel stays open',()=>{
    const {ui,game}=makeUI();click('.game-milestone');
    const host=document.querySelector('.game-sheet');
    expect(host!.getAttribute('data-kind')).toBe('milestones');
    game.buildings[0].residents+=25;game.happiness.byGroup.joves=10;
    ui.update(game,{net:0},{},4);
    expect(document.querySelector('.game-sheet')).toBe(host);
    expect(document.querySelector('.game-milestone-summary')!.textContent).toContain('Cal escoltar: Joves');
    expect(document.querySelector('.game-milestone-summary progress')!.getAttribute('value')).toBe('75');
  });

  it('shows both civic and feed providers, refreshes an open notices hub and exposes showNotices()',()=>{
    const {ui,game,bus,acts}=makeUI();let feed='Primera notícia';
    ui.setPanelProvider('conflicts',body=>body.append(document.createTextNode(game.activeConflicts.map(c=>c.title).join(', ')||'Sense conflictes')));
    ui.setPanelProvider('feed',body=>body.append(document.createTextNode(feed)));
    ui.showNotices();expect(acts.cancel).toHaveBeenCalled();
    expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('notices');
    expect(document.querySelector('.game-sheet-icon')!.textContent).toBe('🔔');
    expect(document.querySelector('.game-sheet-body')!.textContent).toContain('Primera notícia');
    game.activeConflicts=[scriptedConflicts[0]];feed='Segona notícia';bus.emit('feedPosted',{posts:[],headline:null});ui.update(game,{net:0},{},2);
    expect(document.querySelector('.game-sheet-body')!.textContent).toContain(scriptedConflicts[0].title);
    expect(document.querySelector('.game-sheet-body')!.textContent).toContain('Segona notícia');
    expect(document.querySelector('.game-sheet-body')!.textContent).not.toContain('Primera notícia');
    click('.game-menu-toggle');expect(document.querySelectorAll('.game-sheet:not([hidden]):not(.is-leaving)')).toHaveLength(1);
    ui.notify('Nou conflicte',{priority:'conflict'});click('.game-toast-dismiss');
    expect(document.querySelector('.game-sheet')!.getAttribute('data-kind')).toBe('notices');
    expect(document.querySelector('.game-sheet-body')!.textContent).toContain('Segona notícia');
  });
});
