import * as THREE from 'three';

// --- Types ---
export type GameState = 'idle' | 'running' | 'gameOver';

// --- Game Constants ---
export const GAME_CONSTANTS = {
    GRAVITY: -0.018,
    JUMP_POWER: 0.4,
    LANES: [-1.5, 0, 1.5],
    INITIAL_GAME_SPEED: 0.2,
    GAME_SPEED_INCREMENT: 0.0001,
};

// --- Character Definitions ---
export const characters = [
    { 
        name: 'Cube', 
        color: '#00ff99', 
        geometry: () => new THREE.BoxGeometry(0.8, 0.8, 0.8), 
        material: () => new THREE.MeshStandardMaterial({ color: 0x00ff99, emissive: 0x00ff99, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.5 }), 
        yOffset: 0.4 
    },
    { 
        name: 'Sphere', 
        color: '#ff9900', 
        geometry: () => new THREE.SphereGeometry(0.5, 32, 16), 
        material: () => new THREE.MeshStandardMaterial({ color: 0xff9900, emissive: 0xff9900, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.5 }), 
        yOffset: 0.5 
    },
    { 
        name: 'Pyramid', 
        color: '#9900ff', 
        geometry: () => new THREE.ConeGeometry(0.6, 1, 4), 
        material: () => new THREE.MeshStandardMaterial({ color: 0x9900ff, emissive: 0x9900ff, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.5 }), 
        yOffset: 0.5 
    },
];
