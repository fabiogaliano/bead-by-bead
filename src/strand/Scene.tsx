import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, ContactShadows } from '@react-three/drei';
import { Wire } from './Wire';
import { useStore } from '@/store/useStore';
import { STUDIO_BACKGROUND, STUDIO_LIGHTS } from '@/studio/lights';
import { trackPointerDown, wasDrag } from '@/strand/picking';

/**
 * A metal bead has no diffuse term — everything you see on it is a reflection
 * of the environment. A generic soft preset therefore reads as plastic, so the
 * rig mimics a product shoot: hard rectangular softboxes against a dark
 * surround, which is what gives gold its long bright streaks and dark gaps.
 * Lightformers with no explicit rotation aim themselves at the origin.
 */
function StudioEnvironment() {
  return (
    <Environment resolution={512} frames={1}>
      <color attach="background" args={[STUDIO_BACKGROUND]} />
      {STUDIO_LIGHTS.map((light, i) => (
        <Lightformer
          key={i}
          form={light.form}
          intensity={light.intensity}
          color={light.color}
          position={light.position}
          scale={[light.scale[0], light.scale[1], 1]}
        />
      ))}
    </Environment>
  );
}

export function Scene({ paused = false }: { paused?: boolean }) {
  const wireLength = useStore((s) => s.wireLength);

  return (
    <div
      style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, zIndex: 1 }}
      // Records where each gesture started so canvas handlers can tell a click
      // from the tail of an orbit drag that happened to end on the wire.
      onPointerDown={trackPointerDown}
    >
      <Canvas
        dpr={[1, 2]}
        // Parked rather than unmounted while another screen is up: the context
        // and every compiled shader survive, so coming back costs one frame.
        frameloop={paused ? 'never' : 'always'}
        // Framed so the whole U is visible at rest; the necklace hangs well
        // below the origin, so the camera is offset down to match.
        camera={{ position: [0, -0.5, 13], fov: 45 }}
        // Transparent so the page's studio sweep shows through: one background
        // behind both the strand and the interface, with no seam where the
        // canvas ends.
        //
        // Neutral (Khronos PBR Neutral) rather than ACES: it leaves albedo
        // alone through the low and mid range and compresses only highlights,
        // so a bead renders the colour it was authored with. ACES pushes
        // bright saturated colour towards white, which flattened every finish
        // towards the same glossy cream.
        gl={{ alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 0.85 }}
        // Clicking away from the strand drops the selection. The wire's own hit
        // tube already did this, but it only covers the wire — anywhere else on
        // the canvas hit nothing at all, so a selected bead kept its rim no
        // matter where you clicked. Guarded against drags, or releasing an orbit
        // over empty space would deselect.
        onPointerMissed={(e) => {
          if (wasDrag(e)) return;
          useStore.getState().selectBead(null);
        }}
      >
        {/* Lit entirely by the Lightformer environment below. Direct lights on
            top of it would double-count the same rig: they raise the specular
            floor everywhere and flatten the form. */}
        <StudioEnvironment />

        <Wire />

        <ContactShadows position={[0, -4 * wireLength - 0.8, 1.5]} opacity={0.45} scale={16} blur={2.4} far={6} />
        <OrbitControls makeDefault target={[0, -1.5, 0]} enablePan={false} minPolarAngle={Math.PI / 4} maxPolarAngle={Math.PI / 1.5} />
      </Canvas>
    </div>
  );
}
