import { useState, useRef, useEffect, useCallback, RefObject } from 'react';
import * as THREE from 'three';
import { characters, GAME_CONSTANTS, GameState } from '../utils/gameConfig';

// --- Helper Functions for Scene Creation ---
const createCloudTexture = (): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1024;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#050a15'; context.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 60; i++) { const x = Math.random() * canvas.width; const y = Math.random() * canvas.height; const radius = Math.random() * 200 + 150; const gradient = context.createRadialGradient(x, y, 0, x, y, radius); gradient.addColorStop(0, `rgba(40, 45, 60, ${Math.random() * 0.4 + 0.3})`); gradient.addColorStop(1, 'rgba(30, 35, 50, 0)'); context.fillStyle = gradient; context.fillRect(0, 0, canvas.width, canvas.height); }
    const texture = new THREE.CanvasTexture(canvas); texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 4; return texture;
};

const createRoadTexture = (): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 512;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#1c1c1c'; context.fillRect(0, 0, 256, 512);
    const imageData = context.getImageData(0, 0, 256, 512); const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) { const noise = (Math.random() - 0.5) * 20; data[i] += noise; data[i + 1] += noise; data[i + 2] += noise; }
    context.putImageData(imageData, 0, 0);
    for (let i = 0; i < 25; i++) { context.fillStyle = `rgba(0, 0, 0, ${Math.random() * 0.15 + 0.05})`; context.beginPath(); context.ellipse(Math.random() * 256, Math.random() * 512, Math.random() * 20 + 15, Math.random() * 40 + 20, Math.random() * Math.PI, 0, Math.PI * 2); context.fill(); }
    const texture = new THREE.CanvasTexture(canvas); texture.anisotropy = 4; return texture;
};

// --- Hook Definition ---
interface UseGameLoopProps {
    mountRef: RefObject<HTMLDivElement>;
    gameState: GameState;
    setGameState: (state: GameState) => void;
    selectedCharacter: number;
}

export const useGameLoop = ({ mountRef, gameState, setGameState, selectedCharacter }: UseGameLoopProps) => {
    const [score, setScore] = useState(0);
    const [multiplier, setMultiplier] = useState(1);
    
    // Refs for Three.js objects and game state variables
    const game = useRef({
        scene: new THREE.Scene(),
        camera: new THREE.PerspectiveCamera(),
        renderer: null as THREE.WebGLRenderer | null,
        playerGroup: new THREE.Group(),
        obstacles: [] as THREE.Group[],
        roadPlanes: [] as THREE.Mesh[],
        cloudSphere: null as THREE.Mesh | null,
        clock: new THREE.Clock(),
        
        // Game state
        currentLane: 1,
        playerYVelocity: 0,
        gameSpeed: GAME_CONSTANTS.INITIAL_GAME_SPEED,
        dodgeStreak: 0,

        // Visual Effects
        particleSystems: [] as THREE.Group[],
        laneChangeTween: { active: false, progress: 0, duration: 0.2 },
        screenShake: { active: false, intensity: 0, duration: 0, time: 0 },
        cameraShakeOffset: new THREE.Vector3(),

        // Input handling
        touchStartX: 0,
        touchStartY: 0,
    }).current;
    
    // FIX: useRef must be initialized with a value if its type generic does not include `undefined`.
    const animationFrameId = useRef<number | null>(null);

    // --- Core Animation Loop ---
    const animate = useCallback(() => {
        animationFrameId.current = requestAnimationFrame(animate);
        if (!game.renderer || !game.playerGroup) return;

        const delta = game.clock.getDelta();
        game.camera.position.sub(game.cameraShakeOffset);

        if (gameState === 'running') {
            setScore(prev => prev + Math.round(delta * 100 * multiplier));
            game.gameSpeed += GAME_CONSTANTS.GAME_SPEED_INCREMENT;

            // Player physics
            const playerChar = characters[selectedCharacter];
            game.playerGroup.position.y += game.playerYVelocity;
            if (game.playerGroup.position.y > playerChar.yOffset) {
                game.playerYVelocity += GAME_CONSTANTS.GRAVITY;
            } else {
                game.playerYVelocity = 0;
                game.playerGroup.position.y = playerChar.yOffset;
            }
            game.playerGroup.position.x = THREE.MathUtils.lerp(game.playerGroup.position.x, GAME_CONSTANTS.LANES[game.currentLane], 0.2);

            // Scenery and obstacle movement
            game.roadPlanes.forEach(p => { p.position.z += game.gameSpeed; if (p.position.z > 50) p.position.z -= 100; });

            const playerBox = new THREE.Box3().setFromObject(game.playerGroup);
            game.obstacles.forEach((obstacle, index) => {
                obstacle.position.z += game.gameSpeed;
                if (obstacle.position.z > 6) {
                    game.scene.remove(obstacle);
                    game.obstacles.splice(index, 1);
                    game.dodgeStreak++;
                    if (game.dodgeStreak > 0 && game.dodgeStreak % 5 === 0) {
                        setMultiplier(m => m + 1);
                    }
                }

                const obstacleBox = new THREE.Box3().setFromObject(obstacle);
                if (playerBox.intersectsBox(obstacleBox)) {
                    setGameState('gameOver');
                    game.screenShake = { active: true, intensity: 0.3, duration: 0.4, time: 0 };
                }
            });

            if (Math.random() > 0.98 && game.obstacles.length < 10) {
                spawnObstacle();
            }
        }
        
        if (game.cloudSphere) game.cloudSphere.rotation.y += 0.0002;

        // Visual effects update
        updateVisualEffects(delta);
        
        game.camera.position.add(game.cameraShakeOffset);
        game.renderer.render(game.scene, game.camera);
    }, [gameState, setGameState, selectedCharacter, multiplier]);


    // --- Effect Spawners and Updaters ---
    const spawnObstacle = useCallback(() => {
        const obstacleType = Math.random();
        const lane = Math.floor(Math.random() * 3);
        const obstacle = new THREE.Group();

        if (obstacleType < 0.5) { // Car
            const carBody = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 2), new THREE.MeshStandardMaterial({ color: 0xff4444 }));
            const carTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: 0xcc3333 }));
            carTop.position.y = 0.55;
            obstacle.add(carBody, carTop);
            obstacle.position.y = 0.3;
        } else if (obstacleType < 0.8) { // Banner
            const post1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), new THREE.MeshStandardMaterial({ color: 0x888888 }));
            post1.position.x = -1.25;
            const post2 = post1.clone(); post2.position.x = 1.25;
            const banner = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0xeeeeee }));
            banner.position.y = 2.25;
            obstacle.add(post1, post2, banner);
            obstacle.position.y = 1.5;
        } else { // Low Barrier
            const barrier = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 0.3), new THREE.MeshStandardMaterial({ color: 0xffff00 }));
            obstacle.add(barrier); obstacle.position.y = 0.2;
        }

        obstacle.position.x = GAME_CONSTANTS.LANES[lane];
        obstacle.position.z = -50;
        game.obstacles.push(obstacle);
        game.scene.add(obstacle);
    }, [game]);

    const spawnJumpParticles = useCallback(() => {
        if (!game.playerGroup) return;
        const particles = new THREE.Group();
        const particleMaterial = new THREE.MeshBasicMaterial({ color: characters[selectedCharacter].color, transparent: true });
        const particleGeometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);

        for (let i = 0; i < 15; i++) {
            const particle = new THREE.Mesh(particleGeometry, particleMaterial.clone());
            (particle as any).velocity = new THREE.Vector3((Math.random() - 0.5) * 0.05, Math.random() * 0.1 + 0.05, (Math.random() - 0.5) * 0.05);
            (particle as any).life = Math.random() * 0.5 + 0.3;
            particles.add(particle);
        }
        particles.position.copy(game.playerGroup.position);
        particles.position.y = 0.1;
        game.scene.add(particles);
        game.particleSystems.push(particles);
    }, [game, selectedCharacter]);
    
    const updateVisualEffects = useCallback((delta: number) => {
        // Lane change squash/stretch
        if (game.laneChangeTween.active) {
            game.laneChangeTween.progress += delta;
            const tweenProgress = game.laneChangeTween.progress / game.laneChangeTween.duration;
            if (tweenProgress >= 1) {
                game.laneChangeTween.active = false;
                (game.playerGroup.children[0] as THREE.Mesh).scale.set(1, 1, 1);
            } else {
                const scaleVal = Math.sin(Math.PI * tweenProgress);
                const squash = 1 - 0.2 * scaleVal; // Get narrower
                const stretch = 1 + 0.2 * scaleVal; // Get taller
                (game.playerGroup.children[0] as THREE.Mesh).scale.set(squash, stretch, 1);
            }
        }
        
        // Particle system update
        game.particleSystems.forEach((system, index) => {
            let allDead = true;
            system.children.forEach(p => {
                const particle = p as any;
                if (particle.life > 0) {
                    allDead = false;
                    particle.life -= delta;
                    particle.velocity.y -= 0.003;
                    particle.position.add(particle.velocity);
                    (particle.material as THREE.MeshBasicMaterial).opacity = Math.max(0, particle.life * 2);
                } else { particle.visible = false; }
            });
            if (allDead) { game.scene.remove(system); game.particleSystems.splice(index, 1); }
        });
        
        // Screen shake
        if (game.screenShake.active) {
            game.screenShake.time += delta;
            if (game.screenShake.time > game.screenShake.duration) {
                game.screenShake.active = false;
                game.cameraShakeOffset.set(0, 0, 0);
            } else {
                const shakeProgress = game.screenShake.time / game.screenShake.duration;
                const shakeIntensity = game.screenShake.intensity * (1 - shakeProgress);
                game.cameraShakeOffset.set((Math.random() - 0.5) * shakeIntensity, (Math.random() - 0.5) * shakeIntensity, 0);
            }
        }
    }, [game]);


    // --- Game State Management ---
    const resetGameState = useCallback(() => {
        setScore(0);
        setMultiplier(1);
        game.gameSpeed = GAME_CONSTANTS.INITIAL_GAME_SPEED;
        game.dodgeStreak = 0;
        game.currentLane = 1;
        game.playerYVelocity = 0;
        if(game.playerGroup) {
          game.playerGroup.position.set(GAME_CONSTANTS.LANES[game.currentLane], characters[selectedCharacter].yOffset, 0);
        }
        game.obstacles.forEach(obstacle => game.scene.remove(obstacle));
        game.obstacles = [];
    }, [game, selectedCharacter]);


    // --- Event Handlers ---
    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (gameState !== 'running') return;
        if ((event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') && game.currentLane > 0) {
            game.currentLane--; game.laneChangeTween = { active: true, progress: 0, duration: 0.2 };
        }
        if ((event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') && game.currentLane < 2) {
            game.currentLane++; game.laneChangeTween = { active: true, progress: 0, duration: 0.2 };
        }
        if ((event.key === 'ArrowUp' || event.key.toLowerCase() === 'w' || event.key === ' ') && game.playerYVelocity === 0) {
            game.playerYVelocity = GAME_CONSTANTS.JUMP_POWER;
            spawnJumpParticles();
        }
    }, [gameState, game, spawnJumpParticles]);

    const handleTouchStart = useCallback((event: TouchEvent) => { game.touchStartX = event.touches[0].clientX; game.touchStartY = event.touches[0].clientY; }, [game]);
    const handleTouchEnd = useCallback((event: TouchEvent) => {
        if (gameState !== 'running') return;
        const deltaX = event.changedTouches[0].clientX - game.touchStartX;
        const deltaY = event.changedTouches[0].clientY - game.touchStartY;

        if (Math.abs(deltaX) > Math.abs(deltaY)) { // Horizontal
            if (deltaX < -50 && game.currentLane > 0) { game.currentLane--; game.laneChangeTween = { active: true, progress: 0, duration: 0.2 }; }
            if (deltaX > 50 && game.currentLane < 2) { game.currentLane++; game.laneChangeTween = { active: true, progress: 0, duration: 0.2 }; }
        } else { // Vertical
            if (deltaY < -50 && game.playerYVelocity === 0) { game.playerYVelocity = GAME_CONSTANTS.JUMP_POWER; spawnJumpParticles(); }
        }
    }, [gameState, game, spawnJumpParticles]);


    // --- Setup and Teardown Effect ---
    useEffect(() => {
        if (!mountRef.current) return;
        const mount = mountRef.current;

        // --- Scene Initialization ---
        game.camera = new THREE.PerspectiveCamera(75, mount.clientWidth / mount.clientHeight, 0.1, 1000);
        game.camera.position.set(0, 2.5, 5);
        game.camera.lookAt(0, 1, 0);

        game.renderer = new THREE.WebGLRenderer({ antialias: true });
        game.renderer.setSize(mount.clientWidth, mount.clientHeight);
        game.renderer.setPixelRatio(window.devicePixelRatio);
        game.renderer.shadowMap.enabled = true;
        game.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        mount.appendChild(game.renderer.domElement);

        game.scene.fog = new THREE.Fog(0x050a15, 10, 60);
        const ambientLight = new THREE.AmbientLight(0x404090, 1.5);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
        directionalLight.position.set(5, 10, 7.5); directionalLight.castShadow = true;
        game.scene.add(ambientLight, directionalLight);
        
        game.cloudSphere = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 32), new THREE.MeshBasicMaterial({ map: createCloudTexture(), side: THREE.BackSide, transparent: true, opacity: 0.6 }));
        game.scene.add(game.cloudSphere);

        const roadMaterial = new THREE.MeshStandardMaterial({ map: createRoadTexture(), roughness: 0.7, metalness: 0.2 });
        for(let i = 0; i < 2; i++) {
          const plane = new THREE.Mesh(new THREE.PlaneGeometry(8, 50), roadMaterial);
          plane.rotation.x = -Math.PI / 2; plane.position.z = -i * 50; plane.receiveShadow = true;
          game.scene.add(plane); game.roadPlanes.push(plane);
        }

        // --- Event Listeners ---
        const handleResize = () => {
            if (game.renderer) {
                const width = mount.clientWidth; const height = mount.clientHeight;
                game.renderer.setSize(width, height);
                game.camera.aspect = width / height;
                game.camera.updateProjectionMatrix();
            }
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('keydown', handleKeyDown);
        mount.addEventListener('touchstart', handleTouchStart);
        mount.addEventListener('touchend', handleTouchEnd);

        // --- Start Animation Loop ---
        animationFrameId.current = requestAnimationFrame(animate);

        // --- Cleanup ---
        return () => {
            if (animationFrameId.current) {
                cancelAnimationFrame(animationFrameId.current);
            }
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('keydown', handleKeyDown);
            mount.removeEventListener('touchstart', handleTouchStart);
            mount.removeEventListener('touchend', handleTouchEnd);
            game.renderer?.dispose();
            if (game.renderer) {
                mount.removeChild(game.renderer.domElement);
            }
        };
    }, []); // Empty array ensures this runs only once on mount

    // Effect for rebuilding the player model
    useEffect(() => {
        if (!game.scene) return;
        game.scene.remove(game.playerGroup);

        const characterData = characters[selectedCharacter];
        game.playerGroup = new THREE.Group();
        const playerMesh = new THREE.Mesh(characterData.geometry(), characterData.material());
        playerMesh.castShadow = true;
        game.playerGroup.add(playerMesh);
        game.playerGroup.position.y = characterData.yOffset;
        game.playerGroup.position.x = GAME_CONSTANTS.LANES[game.currentLane];
        game.scene.add(game.playerGroup);
    }, [selectedCharacter, game]);

    // Effect for handling game state changes
    useEffect(() => {
        if (gameState === 'running') {
            resetGameState();
        }
    }, [gameState, resetGameState]);

    return { score, multiplier };
};