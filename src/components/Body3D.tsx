import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { BODY_REGIONS_3D, ORGANS, partLabel, regionAt, type Organ } from "../../shared/anatomy";

const BODY_SCALE = 0.001;
const ORGAN_MAX_DIM: Record<string, number> = { brain: 171.9, heart: 150, lungs: 150, liver: 265.7, stomach: 150, kidneys: 157.5, intestines: 174.7 };
const ORGAN_CENTER_RAW: [number, number, number] = [0, 75, 0];
const TEAL = new THREE.Color("#2A9D8F");
const BLACK = new THREE.Color("#000000");

export type BodySex = "male" | "female";
export type BodyTone = "fair" | "dark";
const BODY_KEY = "terviq.body";
function modelPath(sex: BodySex, tone: BodyTone) {
  return `/models/body_${sex}_${tone}.glb`;
}
function readBodyChoice(): { sex: BodySex; tone: BodyTone } {
  try {
    const v = JSON.parse(localStorage.getItem(BODY_KEY) ?? "{}");
    return { sex: v.sex === "female" ? "female" : "male", tone: v.tone === "dark" ? "dark" : "fair" };
  } catch {
    return { sex: "male", tone: "fair" };
  }
}

useGLTF.preload(modelPath("male", "fair"));

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function cloneWithOwnMaterials(src: THREE.Object3D) {
  const s = src.clone(true);
  s.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
    }
  });
  return s;
}

function Body({ selected, onPick, showInside, onReady, sex, tone }: { selected: string | null; onPick: (id: string) => void; showInside: boolean; onReady: () => void; sex: BodySex; tone: BodyTone }) {
  const gltf = useGLTF(modelPath(sex, tone));
  const groupRef = useRef<THREE.Group>(null);

  const model = useMemo(() => {
    const wrapper = new THREE.Group();
    wrapper.add(cloneWithOwnMaterials(gltf.scene));
    wrapper.scale.setScalar(BODY_SCALE);
    return wrapper;
  }, [gltf]);

  useEffect(() => {
    onReady();
  }, [model, onReady]);

  useEffect(() => {
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        m.transparent = showInside;
        m.opacity = showInside ? 0.2 : 1;
        m.depthWrite = !showInside;
        m.needsUpdate = true;
      }
      mesh.raycast = showInside ? () => undefined : THREE.Mesh.prototype.raycast;
    });
  }, [model, showInside]);

  const marker = BODY_REGIONS_3D.find((r) => r.id === selected);

  return (
    <group ref={groupRef}>
      <primitive
        object={model}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (!groupRef.current) return;
          const p = groupRef.current.worldToLocal(e.point.clone());
          onPick(regionAt(p.x, p.y, p.z));
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      />
      {marker && (
        <mesh position={marker.anchor}>
          <sphereGeometry args={[0.1, 24, 24]} />
          <meshBasicMaterial color="#2A9D8F" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function Organ3D({ organ, selected, onPick }: { organ: Organ; selected: string | null; onPick: (id: string) => void }) {
  const gltf = useGLTF(`/models/${organ.file}.glb`);

  const model = useMemo(() => {
    const k = organ.size / ORGAN_MAX_DIM[organ.id];
    const wrapper = new THREE.Group();
    wrapper.add(cloneWithOwnMaterials(gltf.scene));
    wrapper.scale.setScalar(k);
    wrapper.position.set(organ.at[0] - ORGAN_CENTER_RAW[0] * k, organ.at[1] - ORGAN_CENTER_RAW[1] * k, organ.at[2] - ORGAN_CENTER_RAW[2] * k);
    return wrapper;
  }, [gltf, organ]);

  useEffect(() => {
    const on = selected === organ.id;
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.emissive) {
          std.emissive.copy(on ? TEAL : BLACK);
          std.emissiveIntensity = on ? 0.35 : 0;
        }
      }
    });
  }, [model, selected, organ.id]);

  return (
    <primitive
      object={model}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onPick(organ.id);
      }}
      onPointerOver={() => (document.body.style.cursor = "pointer")}
      onPointerOut={() => (document.body.style.cursor = "")}
    />
  );
}

class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return <p className="rounded-xl bg-amber-50 p-4 text-sm text-navy-800">The 3D view could not load on this device. Use the list of body parts below. It works the same way.</p>;
    }
    return this.props.children;
  }
}

export interface Body3DProps {
  selected: string | null;
  onSelect: (id: string) => void;
  showInside: boolean;
  onShowInsideChange: (v: boolean) => void;
}

export default function Body3D({ selected, onSelect, showInside, onShowInsideChange }: Body3DProps) {
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<{ sex: BodySex; tone: BodyTone }>(() => readBodyChoice());
  function setChoicePart(part: Partial<{ sex: BodySex; tone: BodyTone }>) {
    const next = { ...choice, ...part };
    setChoice(next);
    setReady(false);
    try { localStorage.setItem(BODY_KEY, JSON.stringify(next)); } catch { /* storage may be blocked */ }
  }
  const reduced = prefersReducedMotion();
  const onReady = useMemo(() => () => setReady(true), []);

  function pickOrgan(id: string) {
    onShowInsideChange(true);
    onSelect(id);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div>
        <div className="body3d-stage relative h-[460px] overflow-hidden rounded-xl2 bg-gradient-to-b from-navy-50 to-white ring-1 ring-navy-100">
          <div className="absolute inset-0" role="img" aria-label="Three-dimensional model of the human body. Drag to turn it, pinch or scroll to zoom, and tap a part to choose it. Use the list beside it if you cannot use touch or a mouse.">
            <ViewerBoundary>
              <Canvas camera={{ position: [0, 0.95, 3.7], fov: 35 }} dpr={[1, 2]}>
                <ambientLight intensity={0.9} />
                <directionalLight position={[2, 3, 4]} intensity={1.1} />
                <directionalLight position={[-2, 1, -3]} intensity={0.4} />
                <Suspense fallback={null}>
                  <Body key={`${showInside ? "inside" : "outside"}-${choice.sex}-${choice.tone}`} selected={selected} onPick={onSelect} showInside={showInside} onReady={onReady} sex={choice.sex} tone={choice.tone} />
                  {showInside &&
                    ORGANS.map((o) => (
                      <Suspense key={o.id} fallback={null}>
                        <Organ3D organ={o} selected={selected} onPick={pickOrgan} />
                      </Suspense>
                    ))}
                </Suspense>
                <OrbitControls
                  target={[0, 0.88, 0]}
                  enablePan={false}
                  minDistance={1.4}
                  maxDistance={5}
                  enableDamping={!reduced}
                  rotateSpeed={0.8}
                />
              </Canvas>
            </ViewerBoundary>
          </div>
          {!ready && <p role="status" className="absolute inset-0 flex items-center justify-center text-navy-800">Loading the body model…</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-3" role="group" aria-label="Choose the figure">
          <span className="self-center text-sm font-semibold text-navy-800">Figure</span>
          {(["male", "female"] as BodySex[]).map((x) => (
            <button key={x} type="button" aria-pressed={choice.sex === x} onClick={() => setChoicePart({ sex: x })}
              className={`min-h-[44px] rounded-xl border-2 px-4 font-semibold ${choice.sex === x ? "border-teal-700 bg-teal-50 text-navy-800" : "border-navy-100 bg-white text-navy-800"}`}>
              {x === "male" ? "Male" : "Female"}
            </button>
          ))}
          <span className="ml-2 self-center text-sm font-semibold text-navy-800">Skin tone</span>
          {(["fair", "dark"] as BodyTone[]).map((x) => (
            <button key={x} type="button" aria-pressed={choice.tone === x} onClick={() => setChoicePart({ tone: x })}
              className={`min-h-[44px] rounded-xl border-2 px-4 font-semibold ${choice.tone === x ? "border-teal-700 bg-teal-50 text-navy-800" : "border-navy-100 bg-white text-navy-800"}`}>
              {x === "fair" ? "Fair" : "Dark"}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-800">Drag to turn. Pinch or scroll to zoom. Tap a part to choose it.</p>
          <label className="inline-flex min-h-[44px] items-center gap-3 rounded-xl border-2 border-navy-100 bg-white px-4 font-semibold text-navy-800">
            <input type="checkbox" className="h-5 w-5 accent-teal-600" checked={showInside} onChange={(e) => onShowInsideChange(e.target.checked)} />
            Show inside (organs)
          </label>
        </div>
      </div>

      <nav aria-label="Choose a body part" className="space-y-5">
        <div>
          <h3 className="font-semibold text-navy-800">Outside</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {BODY_REGIONS_3D.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => onSelect(r.id)}
                  aria-pressed={selected === r.id}
                  className={`min-h-[44px] w-full rounded-xl px-3 text-left font-semibold ${selected === r.id ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800 hover:border-teal-600"}`}
                >
                  {r.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold text-navy-800">Inside</h3>
          <ul className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {ORGANS.map((o) => (
              <li key={o.id}>
                <button
                  onClick={() => pickOrgan(o.id)}
                  aria-pressed={selected === o.id}
                  className={`min-h-[44px] w-full rounded-xl px-3 text-left font-semibold ${selected === o.id ? "bg-navy-800 text-white" : "border-2 border-navy-100 bg-white text-navy-800 hover:border-teal-600"}`}
                >
                  {o.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
        {selected && <p className="rounded-xl bg-teal-50 p-3 text-sm text-navy-800" aria-live="polite">Chosen: <strong>{partLabel(selected)}</strong></p>}
      </nav>
    </div>
  );
}
