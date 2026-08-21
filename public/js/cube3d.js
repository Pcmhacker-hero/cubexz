/**
 * @fileoverview 3D Rubik's Cube visualization using Three.js.
 * Renders a premium-looking 3×3×3 cube with animated face rotations,
 * facelet-level color state management, and smooth eased transitions.
 * @module cube3d
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Sticker color palette keyed by standard Rubik's face letters. */
const STICKER_COLORS = {
    'U': 0xFFFFFF,  // white
    'R': 0xFF3B30,  // red
    'F': 0x34C759,  // green
    'D': 0xFFD60A,  // yellow
    'L': 0xFF9500,  // orange
    'B': 0x007AFF,  // blue
};

/** Dark color used for internal (non-sticker) cubie faces. */
const INTERNAL_COLOR = 0x1a1a1a;

/**
 * Material face indices for BoxGeometry / RoundedBoxGeometry.
 * Order: +x, -x, +y, -y, +z, -z  →  indices 0–5.
 */
const FACE_INDEX = {
    '+x': 0,
    '-x': 1,
    '+y': 2,
    '-y': 3,
    '+z': 4,
    '-z': 5,
};

/**
 * Cubic ease-in-out for silky smooth animation.
 * @param {number} t - Progress in [0, 1].
 * @returns {number} Eased value in [0, 1].
 */
function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Build the complete facelet → (cubie position, face direction) mapping.
 * Returns an array of 54 entries: `{ pos: {x,y,z}, face: string }`.
 *
 * Facelet string order: U(0-8) R(9-17) F(18-26) D(27-35) L(36-44) B(45-53).
 * Each face is a 3×3 grid:
 * ```
 * [0] [1] [2]
 * [3] [4] [5]
 * [6] [7] [8]
 * ```
 * @returns {Array<{pos: {x:number,y:number,z:number}, face: string}>}
 */
function buildFaceletMap() {
    const map = new Array(54);

    // ── U face  (y = 1, +y sticker) ──────────────────────────────
    const U = [
        { x: -1, y: 1, z: -1 }, { x: 0, y: 1, z: -1 }, { x: 1, y: 1, z: -1 },
        { x: -1, y: 1, z:  0 }, { x: 0, y: 1, z:  0 }, { x: 1, y: 1, z:  0 },
        { x: -1, y: 1, z:  1 }, { x: 0, y: 1, z:  1 }, { x: 1, y: 1, z:  1 },
    ];
    for (let i = 0; i < 9; i++) map[i] = { pos: U[i], face: '+y' };

    // ── R face  (x = 1, +x sticker) - Kociemba: Left=F, Right=B -> Front to Back ──
    const R = [
        { x: 1, y:  1, z:  1 }, { x: 1, y:  1, z:  0 }, { x: 1, y:  1, z: -1 },
        { x: 1, y:  0, z:  1 }, { x: 1, y:  0, z:  0 }, { x: 1, y:  0, z: -1 },
        { x: 1, y: -1, z:  1 }, { x: 1, y: -1, z:  0 }, { x: 1, y: -1, z: -1 },
    ];
    for (let i = 0; i < 9; i++) map[9 + i] = { pos: R[i], face: '+x' };

    // ── F face  (z = 1, +z sticker) ─────────────────────────────
    const F = [
        { x: -1, y:  1, z: 1 }, { x: 0, y:  1, z: 1 }, { x: 1, y:  1, z: 1 },
        { x: -1, y:  0, z: 1 }, { x: 0, y:  0, z: 1 }, { x: 1, y:  0, z: 1 },
        { x: -1, y: -1, z: 1 }, { x: 0, y: -1, z: 1 }, { x: 1, y: -1, z: 1 },
    ];
    for (let i = 0; i < 9; i++) map[18 + i] = { pos: F[i], face: '+z' };

    // ── D face  (y = -1, -y sticker) ────────────────────────────
    const D = [
        { x: -1, y: -1, z:  1 }, { x: 0, y: -1, z:  1 }, { x: 1, y: -1, z:  1 },
        { x: -1, y: -1, z:  0 }, { x: 0, y: -1, z:  0 }, { x: 1, y: -1, z:  0 },
        { x: -1, y: -1, z: -1 }, { x: 0, y: -1, z: -1 }, { x: 1, y: -1, z: -1 },
    ];
    for (let i = 0; i < 9; i++) map[27 + i] = { pos: D[i], face: '-y' };

    // ── L face  (x = -1, -x sticker) - Kociemba: Left=B, Right=F -> Back to Front ──
    const L = [
        { x: -1, y:  1, z: -1 }, { x: -1, y:  1, z:  0 }, { x: -1, y:  1, z:  1 },
        { x: -1, y:  0, z: -1 }, { x: -1, y:  0, z:  0 }, { x: -1, y:  0, z:  1 },
        { x: -1, y: -1, z: -1 }, { x: -1, y: -1, z:  0 }, { x: -1, y: -1, z:  1 },
    ];
    for (let i = 0; i < 9; i++) map[36 + i] = { pos: L[i], face: '-x' };

    // ── B face  (z = -1, -z sticker) ────────────────────────────
    const B = [
        { x:  1, y:  1, z: -1 }, { x: 0, y:  1, z: -1 }, { x: -1, y:  1, z: -1 },
        { x:  1, y:  0, z: -1 }, { x: 0, y:  0, z: -1 }, { x: -1, y:  0, z: -1 },
        { x:  1, y: -1, z: -1 }, { x: 0, y: -1, z: -1 }, { x: -1, y: -1, z: -1 },
    ];
    for (let i = 0; i < 9; i++) map[45 + i] = { pos: B[i], face: '-z' };

    return map;
}

/**
 * Move definitions: which axis to rotate around, which slice value to select,
 * and the base rotation angle (before prime / double modifiers).
 * Positive angle = counter-clockwise when looking from the positive end of the axis.
 * We follow the Singmaster convention where a "clockwise" turn of a face
 * means clockwise when looking directly AT that face.
 */
const MOVE_DEFS = {
    'R': { axis: 'x', slice:  1, angle: -Math.PI / 2 },
    'L': { axis: 'x', slice: -1, angle:  Math.PI / 2 },
    'U': { axis: 'y', slice:  1, angle: -Math.PI / 2 },
    'D': { axis: 'y', slice: -1, angle:  Math.PI / 2 },
    'F': { axis: 'z', slice:  1, angle: -Math.PI / 2 },
    'B': { axis: 'z', slice: -1, angle:  Math.PI / 2 },
};

// ─────────────────────────────────────────────────────────────────────────────
// Cube3D class
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Interactive 3D Rubik's Cube rendered in a DOM container.
 *
 * @example
 * const cube = new Cube3D(document.getElementById('viewer'));
 * cube.setState('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
 * await cube.animateMove("R'", 400);
 */
export class Cube3D {
    /**
     * @param {HTMLElement} container - DOM element to render into.
     */
    constructor(container) {
        /** @type {HTMLElement} */
        this.container = container;

        // ── Scene ────────────────────────────────────────────────
        /** @type {THREE.Scene} */
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a1a);

        // ── Camera ───────────────────────────────────────────────
        const aspect = container.clientWidth / container.clientHeight || 1;
        /** @type {THREE.PerspectiveCamera} */
        this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
        this.camera.position.set(5, 4, 5);
        this.camera.lookAt(0, 0, 0);

        // ── Device profile ───────────────────────────────────────
        const dpr = window.devicePixelRatio || 1;
        /** @private Coarse pointer / small screen → mobile profile. */
        this._isMobile = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
        /** @private Honour OS-level reduced motion. */
        this._reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // ── Renderer ─────────────────────────────────────────────
        /** @type {THREE.WebGLRenderer} */
        this.renderer = new THREE.WebGLRenderer({
            // High-DPI screens don't benefit visually from MSAA, but it costs a lot.
            antialias: dpr < 1.5,
            alpha: true,
            powerPreference: 'high-performance',
            stencil: false,
            depth: true,
        });
        this.renderer.setPixelRatio(Math.min(dpr, this._isMobile ? 1.75 : 2));
        this.renderer.setSize(container.clientWidth, container.clientHeight);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        this.renderer.domElement.style.touchAction = 'none';
        this.renderer.domElement.style.display = 'block';
        container.appendChild(this.renderer.domElement);

        // ── Lighting ─────────────────────────────────────────────
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(5, 5, 5);
        this.scene.add(dirLight);

        // Extra fill light from the opposite side for a premium look
        const fillLight = new THREE.DirectionalLight(0xffffff, 0.3);
        fillLight.position.set(-4, -2, -4);
        this.scene.add(fillLight);

        // ── Controls ─────────────────────────────────────────────
        /** @type {OrbitControls} */
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = this._isMobile ? 0.18 : 0.12;
        this.controls.rotateSpeed = this._isMobile ? 0.75 : 1;
        this.controls.zoomSpeed = this._isMobile ? 0.6 : 1;
        this.controls.autoRotate = false;
        this.controls.minDistance = 5;
        this.controls.maxDistance = 15;
        this.controls.enablePan = false;
        // One finger orbits, two fingers pinch-zoom (no accidental panning).
        this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
        this.controls.addEventListener('change', () => this.requestRender());


        // ── Cubies ───────────────────────────────────────────────
        /**
         * All 26 visible cubies.
         * Each entry: `{ mesh, materials, position: {x,y,z} }`
         * `materials` is the 6-element array assigned to the mesh.
         * @type {Array<{mesh: THREE.Mesh, materials: THREE.MeshStandardMaterial[], position: {x:number,y:number,z:number}, edges: THREE.LineSegments}>}
         */
        this.cubies = [];

        /** @type {Array<{pos:{x:number,y:number,z:number}, face:string}>} */
        this._faceletMap = buildFaceletMap();

        /** Whether an animation is currently in-flight. */
        this._animating = false;

        /**
         * Active slice rotation, driven by the single shared render loop.
         * @type {null|{pivot: THREE.Group, axisVec: THREE.Vector3, angle: number, duration: number, start: number, affected: Array<object>, resolve: Function}}
         * @private
         */
        this._activeMove = null;

        this._buildCube();

        // ── Render loop (on-demand) ──────────────────────────────
        /** @type {number|null} */
        this._rafId = null;
        /** @private Render only when something actually changed. */
        this._needsRender = true;
        /** @private Skip work entirely when off-screen or tab hidden. */
        this._visible = true;
        this._animate = this._animate.bind(this);
        this._rafId = requestAnimationFrame(this._animate);

        // ── Resize observer (throttled to one render frame) ──────
        /** @type {ResizeObserver} */
        this._resizeObserver = new ResizeObserver(() => {
            if (this._resizePending) return;
            this._resizePending = true;
            requestAnimationFrame(() => {
                this._resizePending = false;
                this.resize();
            });
        });
        this._resizeObserver.observe(container);

        // ── Pause rendering when scrolled out of view ────────────
        /** @type {IntersectionObserver} */
        this._intersectionObserver = new IntersectionObserver((entries) => {
            this._visible = entries.some(e => e.isIntersecting);
            if (this._visible) this.requestRender();
        }, { threshold: 0 });
        this._intersectionObserver.observe(container);

        /** @private */
        this._onVisibilityChange = () => {
            if (!document.hidden) this.requestRender();
        };
        document.addEventListener('visibilitychange', this._onVisibilityChange);

    }

    // ─────────────────────────────────────────────────────────────
    // Cube construction
    // ─────────────────────────────────────────────────────────────

    /**
     * Build the 26 cubies and add them to the scene.
     * @private
     */
    _buildCube() {
        // Fewer bevel segments on mobile: same silhouette, far fewer triangles.
        const segments = this._isMobile ? 2 : 4;
        const geometry = new RoundedBoxGeometry(0.93, 0.93, 0.93, segments, 0.06);
        /** @private Shared cubie geometry (disposed once). */
        this._cubieGeometry = geometry;

        // One edge geometry + material shared by all 26 cubies (was 26 of each).
        const edgeGeometry = new THREE.EdgesGeometry(geometry, 15);
        const edgeMaterial = new THREE.LineBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.6,
        });
        /** @private */
        this._edgeGeometry = edgeGeometry;
        /** @private */
        this._edgeMaterial = edgeMaterial;

        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                for (let z = -1; z <= 1; z++) {
                    // Skip the invisible center cubie
                    if (x === 0 && y === 0 && z === 0) continue;

                    const materials = this._buildCubieMaterials(x, y, z);
                    const mesh = new THREE.Mesh(geometry, materials);
                    mesh.position.set(x, y, z);
                    mesh.frustumCulled = false;

                    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
                    edges.frustumCulled = false;
                    mesh.add(edges);

                    this.scene.add(mesh);
                    this.cubies.push({ mesh, materials, edges, position: { x, y, z } });
                }
            }
        }
    }


    /**
     * Create the 6 materials for a cubie at the given grid position.
     * Outer faces get a colored sticker material; inner faces get dark plastic.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {THREE.MeshStandardMaterial[]} Array of 6 materials.
     * @private
     */
    _buildCubieMaterials(x, y, z) {
        /**
         * Helper: if the face is exposed on the outside, return a sticker
         * material with a default solved-state color; otherwise dark plastic.
         */
        const mat = (exposed, defaultColor) => {
            if (exposed) {
                return new THREE.MeshStandardMaterial({
                    color: defaultColor,
                    roughness: 0.3,
                    metalness: 0.05,
                    flatShading: false,
                });
            }
            return new THREE.MeshStandardMaterial({
                color: INTERNAL_COLOR,
                roughness: 0.9,
                metalness: 0.0,
            });
        };

        // Material order: +x, -x, +y, -y, +z, -z
        return [
            mat(x ===  1, STICKER_COLORS['R']),  // +x  → R
            mat(x === -1, STICKER_COLORS['L']),  // -x  → L
            mat(y ===  1, STICKER_COLORS['U']),  // +y  → U
            mat(y === -1, STICKER_COLORS['D']),  // -y  → D
            mat(z ===  1, STICKER_COLORS['F']),  // +z  → F
            mat(z === -1, STICKER_COLORS['B']),  // -z  → B
        ];
    }

    // ─────────────────────────────────────────────────────────────
    // State management
    // ─────────────────────────────────────────────────────────────

    /**
     * Set the cube's visual state from a 54-character facelet string.
     *
     * The string uses face letters (U R F D L B) to indicate colors.
     * Order: U0-U8, R0-R8, F0-F8, D0-D8, L0-L8, B0-B8.
     *
     * **Important:** This resets cubie positions to their solved-state grid
     * locations so the facelet map is valid again.
     *
     * @param {string} faceletString - 54-char cube state.
     */
    setState(faceletString) {
        if (faceletString.length !== 54) {
            console.error(`setState: expected 54 chars, got ${faceletString.length}`);
            return;
        }

        // Reset every cubie back to its home position so the facelet map
        // (which is defined relative to solved positions) works correctly.
        this._resetCubiePositions();

        for (let i = 0; i < 54; i++) {
            const letter = faceletString[i];
            const color = STICKER_COLORS[letter];
            if (color === undefined) {
                console.warn(`setState: unknown facelet letter '${letter}' at index ${i}`);
                continue;
            }
            const { pos, face } = this._faceletMap[i];
            const cubie = this._findCubieAt(pos.x, pos.y, pos.z);
            if (!cubie) continue;
            const matIdx = FACE_INDEX[face];
            cubie.materials[matIdx].color.setHex(color);
            cubie.materials[matIdx].needsUpdate = true;
        }

        this.requestRender();
    }


    /**
     * Reset all cubies to their original grid positions and clear rotations.
     * @private
     */
    _resetCubiePositions() {
        let idx = 0;
        for (let x = -1; x <= 1; x++) {
            for (let y = -1; y <= 1; y++) {
                for (let z = -1; z <= 1; z++) {
                    if (x === 0 && y === 0 && z === 0) continue;
                    const cubie = this.cubies[idx];
                    cubie.mesh.position.set(x, y, z);
                    cubie.mesh.rotation.set(0, 0, 0);
                    cubie.mesh.updateMatrix();
                    cubie.position = { x, y, z };
                    idx++;
                }
            }
        }
    }

    /**
     * Find a cubie whose tracked position matches (x, y, z).
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {{mesh: THREE.Mesh, materials: THREE.MeshStandardMaterial[], position: {x:number,y:number,z:number}}|undefined}
     * @private
     */
    _findCubieAt(x, y, z) {
        return this.cubies.find(c =>
            Math.round(c.position.x) === x &&
            Math.round(c.position.y) === y &&
            Math.round(c.position.z) === z
        );
    }

    // ─────────────────────────────────────────────────────────────
    // Move animation
    // ─────────────────────────────────────────────────────────────

    /**
     * Animate a single move on the cube.
     *
     * @param {string} move - Singmaster notation (e.g. "R", "U'", "F2").
     * @param {number} [duration=400] - Animation duration in milliseconds.
     * @returns {Promise<void>} Resolves when the animation completes.
     */
    animateMove(move, duration = 400) {
        return new Promise((resolve) => {
            // Parse move string
            const face = move[0];
            const modifier = move.substring(1); // '', "'", or '2'

            const def = MOVE_DEFS[face];
            if (!def) {
                console.error(`animateMove: unknown face '${face}'`);
                resolve();
                return;
            }

            let angle = def.angle;
            if (modifier === "'") angle = -angle;
            else if (modifier === '2') angle *= 2;

            const { axis, slice } = def;

            // Select affected cubies (those in the rotating slice)
            const affected = this.cubies.filter(c => {
                const val = Math.round(c.position[axis]);
                return val === slice;
            });

            if (affected.length === 0) {
                resolve();
                return;
            }

            // Finish any in-flight move instantly so moves never overlap.
            if (this._activeMove) this._finishMove();

            // Create a temporary pivot group
            const pivot = new THREE.Group();
            pivot.matrixAutoUpdate = true;
            this.scene.add(pivot);

            // Reparent affected cubie meshes into the pivot
            for (const cubie of affected) {
                pivot.attach(cubie.mesh);
            }

            const axisVec = new THREE.Vector3(
                axis === 'x' ? 1 : 0,
                axis === 'y' ? 1 : 0,
                axis === 'z' ? 1 : 0,
            );

            // Reduced motion / off-screen → no interpolation, just apply the move.
            const effectiveDuration = (this._reducedMotion || !this._visible || document.hidden)
                ? 0
                : Math.max(0, duration);

            this._activeMove = {
                pivot,
                axisVec,
                angle,
                duration: effectiveDuration,
                start: performance.now(),
                affected,
                resolve,
            };
            this._animating = true;

            if (effectiveDuration === 0) {
                this._finishMove();
                return;
            }

            this.requestRender();
        });
    }

    /**
     * Bake the active move's final transform back into the scene graph.
     * @private
     */
    _finishMove() {
        const active = this._activeMove;
        if (!active) return;
        this._activeMove = null;
        this._animating = false;

        const { pivot, axisVec, angle, affected, resolve } = active;

        // Snap to exact final rotation
        pivot.setRotationFromAxisAngle(axisVec, angle);
        pivot.updateMatrixWorld(true);

        // Re-parent cubies back to the scene with world transforms baked in
        for (const cubie of affected) {
            this.scene.attach(cubie.mesh);

            // Update tracked position (round to prevent drift)
            cubie.position.x = Math.round(cubie.mesh.position.x);
            cubie.position.y = Math.round(cubie.mesh.position.y);
            cubie.position.z = Math.round(cubie.mesh.position.z);

            // Snap mesh position to the rounded integer grid
            cubie.mesh.position.set(
                cubie.position.x,
                cubie.position.y,
                cubie.position.z,
            );
        }

        this.scene.remove(pivot);
        this.requestRender();
        resolve();
    }

    // ─────────────────────────────────────────────────────────────
    // Render loop & resize
    // ─────────────────────────────────────────────────────────────

    /**
     * Request a single render on the next frame.
     * Cheap to call repeatedly — renders are coalesced per frame.
     */
    requestRender() {
        this._needsRender = true;
    }

    /**
     * Main render loop. Runs continuously but only touches the GPU when the
     * scene actually changed (an animating move, camera damping, or an
     * explicit requestRender), and idles entirely when hidden/off-screen.
     * @private
     */
    _animate() {
        this._rafId = requestAnimationFrame(this._animate);

        if (!this._visible || document.hidden) {
            // Off-screen or backgrounded: don't burn GPU time, but never stall
            // a pending turn — apply it instantly so playback keeps progressing.
            if (this._activeMove) this._finishMove();
            return;
        }


        // Advance the active slice rotation.
        if (this._activeMove) {
            const active = this._activeMove;
            const rawT = Math.min((performance.now() - active.start) / active.duration, 1);
            if (rawT >= 1) {
                this._finishMove();
            } else {
                active.pivot.setRotationFromAxisAngle(active.axisVec, active.angle * easeInOutCubic(rawT));
                this._needsRender = true;
            }
        }

        // controls.update() returns true while damping is still settling.
        if (this.controls.update()) this._needsRender = true;

        if (this._needsRender) {
            this._needsRender = false;
            this.renderer.render(this.scene, this.camera);
        }
    }

    /**
     * Resize the renderer and camera to match the container's current dimensions.
     */
    resize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w === 0 || h === 0) return;

        const dpr = window.devicePixelRatio || 1;
        this.renderer.setPixelRatio(Math.min(dpr, this._isMobile ? 1.75 : 2));
        this.camera.aspect = w / h;
        // Pull the camera back a touch on narrow/portrait viewports so the
        // whole cube stays in frame without the user pinching out.
        this.camera.fov = w / h < 1 ? 58 : 45;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.requestRender();
    }


    // ─────────────────────────────────────────────────────────────
    // Cleanup
    // ─────────────────────────────────────────────────────────────

    /**
     * Dispose of all Three.js resources and observers.
     * Call this when removing the cube from the DOM.
     */
    dispose() {
        // Stop animation loop
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }

        // Remove observers / listeners
        if (this._resizeObserver) {
            this._resizeObserver.disconnect();
            this._resizeObserver = null;
        }
        if (this._intersectionObserver) {
            this._intersectionObserver.disconnect();
            this._intersectionObserver = null;
        }
        if (this._onVisibilityChange) {
            document.removeEventListener('visibilitychange', this._onVisibilityChange);
            this._onVisibilityChange = null;
        }
        this._activeMove = null;

        // Dispose controls
        this.controls.dispose();

        // Dispose cubies (geometry and edge resources are shared, freed below)
        for (const cubie of this.cubies) {
            for (const mat of cubie.materials) {
                mat.dispose();
            }
            this.scene.remove(cubie.mesh);
        }
        this.cubies.length = 0;

        this._cubieGeometry?.dispose();
        this._edgeGeometry?.dispose();
        this._edgeMaterial?.dispose();


        // Dispose renderer
        this.renderer.dispose();
        if (this.renderer.domElement.parentElement) {
            this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
        }
    }
}
