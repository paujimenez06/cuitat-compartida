import * as THREE from 'three';
import './style.css';

const stage = document.querySelector<HTMLDivElement>('#stage')!;
const ui = document.querySelector<HTMLDivElement>('#ui')!;
const title = document.createElement('h1');
title.textContent = 'Ciutat Compartida';
ui.append(title);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc8e6ee);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(10, 12, 14);
camera.lookAt(0, 0, 0);
const plane = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ color: 0x6fa85b }));
plane.rotation.x = -Math.PI / 2;
scene.add(plane);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
stage.append(renderer.domElement);
function resize(): void {
  camera.aspect = stage.clientWidth / stage.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(stage.clientWidth, stage.clientHeight);
  renderer.render(scene, camera);
}
window.addEventListener('resize', resize);
resize();
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('resize', resize);
    plane.geometry.dispose();
    plane.material.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    title.remove();
  });
}
