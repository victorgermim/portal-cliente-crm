"use client";

import { useFrame } from "@react-three/fiber";
import { useScroll, SpotLight } from "@react-three/drei";
import { useRef, useMemo } from "react";
import * as THREE from "three";
import { easing } from "maath";
import { useInterface } from "@/lib/store";
import { marca } from "@/config/marca";

// Mascote 3D da marca: uma esfera escura com olhos que seguem o mouse e piscam.
// A luz do projetor usa as cores de config/marca.ts.

function ArchEye({ color, position, rotation, scaleY = 1 }: { color: THREE.Color, position: [number, number, number], rotation?: [number, number, number], scaleY?: number }) {
    const shape = useMemo(() => {
        const s = new THREE.Shape();
        const w = 0.35; 
        const h = 0.4;  
        const r = w / 2;

        s.moveTo(-w / 2, -h / 2);
        s.lineTo(w / 2, -h / 2);
        s.lineTo(w / 2, h / 2 - r);
        s.absarc(0, h / 2 - r, r, 0, Math.PI, false);
        s.lineTo(-w / 2, -h / 2);

        return s;
    }, []);

    const extrudeSettings = useMemo(() => ({
        steps: 1,
        depth: 0.05,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 4
    }), []);

    return (
        <mesh position={position} rotation={rotation} scale={[1, scaleY, 1]}>
            <extrudeGeometry args={[shape, extrudeSettings]} />
            <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
    );
}

export default function Mascote3D() {
    const scroll = useScroll(); 
    const meshRef = useRef<THREE.Group>(null);
    const eyesRef = useRef<THREE.Group>(null);
    const lightRef = useRef<THREE.SpotLight>(null);
    
    // Blink State
    const blinkTimer = useRef(Math.random() * 2 + 2);
    const isBlinking = useRef(false);

    // Using the store we just created
    const { tema, estadoMascote } = useInterface();

    // Theme Colors
    const themeColors = useMemo(() => ({
        crescimento: marca.cores.primaria,
        automacao: marca.cores.secundaria,
        design: marca.cores.secundaria,
        neutro: '#ffffff'
    }), []);

    useFrame((state, delta) => {
        if (!meshRef.current || !eyesRef.current) return;

        // Default to 0 if scroll is not available (e.g. not inside ScrollControls)
        const offset = scroll?.offset || 0;

        // Position Interpolation
        // Hero: [0, 0.4, 0]
        
        const targetX = 0;
        let targetY = 0.4;
        const targetZ = 0;
        const targetRotY = 0;

        // Scroll Logic (simplified for Dashboard context - mostly fixed position or responding to interactions)
                // Let's keep the user's logic but adapt defaults if needed.
        
        // Continuous Gentle Float (Breathing)
        const floatY = Math.sin(state.clock.elapsedTime) * 0.1; 
        targetY += floatY;
        
        // Smooth Damping
        easing.damp3(meshRef.current.position, [targetX, targetY, targetZ], 0.5, delta);
        easing.damp(meshRef.current.rotation, "y", targetRotY, 0.5, delta);

        // -- Gaze Logic --
        // Mouse influence
        const mouseFactor = 1;
        const currentLookX = -state.pointer.y * 0.15 * mouseFactor;
        const currentLookY = (state.pointer.x * 0.15 * mouseFactor);
        
        easing.dampE(eyesRef.current.rotation, [currentLookX, currentLookY, 0], 0.2, delta);

        // -- Expressions & Wake Up --
        let targetEyeScaleY = 1;

        if (estadoMascote === 'DORMINDO') {
            targetEyeScaleY = 0.02; // Closed eyes
        } else if (estadoMascote === 'ACORDADO') {
            targetEyeScaleY = 1; // Open
        } else if (estadoMascote === 'COMANDO') {
            targetEyeScaleY = 1.2; // Intense / Wide
        }

        if (tema === 'crescimento') targetEyeScaleY = 0.6; // Squint/Concetrated
        if (tema === 'design') targetEyeScaleY = 1.2; // Wide/Wonder
        
        // Blinking (Only if awake)
        if (estadoMascote !== 'DORMINDO' && estadoMascote !== 'COMANDO') {
            blinkTimer.current -= delta;
            if (blinkTimer.current <= 0) {
                blinkTimer.current = Math.random() * 2 + 2;
                isBlinking.current = true;
            }
            
            if (isBlinking.current) {
                 // Blink override
                 easing.damp(eyesRef.current.scale, "y", 0.02, 0.1, delta);
                 if (eyesRef.current.scale.y < 0.05) isBlinking.current = false;
            } else {
                 easing.damp(eyesRef.current.scale, "y", targetEyeScaleY, 0.2, delta);
            }
        } else {
             const finalScale = estadoMascote === 'COMANDO' ? 1.2 : 0.02;
             easing.damp(eyesRef.current.scale, "y", finalScale, 0.2, delta);
        }

        // Light Intensity & Color Control
        if (lightRef.current) {
            const isProjecting = estadoMascote === 'PROJETANDO';
            const lightIntensity = isProjecting ? 20 : 0;
            easing.damp(lightRef.current, "intensity", lightIntensity, 0.5, delta);
            
            // Smooth Color Transition
            const targetColor = themeColors[tema as keyof typeof themeColors] || '#ffffff';
            easing.dampC(lightRef.current.color, targetColor, 0.5, delta);
        }
    });

    return (
        <group ref={meshRef} position={[0, 0.4, 0]}>
             {/* Projector Light */}
             <SpotLight 
                ref={lightRef}
                position={[0, 0, 1.2]} 
                target-position={[0, 0, 5]} 
                angle={0.5}
                penumbra={0.5}
                distance={10}
                color="white" 
                intensity={0}
                castShadow
             />

             {/* Main Body */}
            <mesh>
                <sphereGeometry args={[1, 64, 64]} />
                <meshPhysicalMaterial
                    color="black"
                    roughness={0.2}
                    metalness={0.8}
                    clearcoat={1}
                    clearcoatRoughness={0.1}
                    envMapIntensity={1.5}
                />
            </mesh>
            
            {/* Eyes Container */}
            <group ref={eyesRef}>
                <ArchEye color={new THREE.Color("white")} position={[-0.22, 0.1, 0.96]} rotation={[0, 0.1, 0]} />
                <ArchEye color={new THREE.Color("white")} position={[0.22, 0.1, 0.96]} rotation={[0, -0.1, 0]} />
            </group>
        </group>
    );
}
