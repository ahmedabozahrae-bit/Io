import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from '../core/engine';
import { HudSnapshot, Language, STRINGS, TouchButtonLayout } from '../core/types';
import { RotateCw } from 'lucide-react';
import { TouchIcon } from './TouchIcons';

interface TouchProps {
  engine: GameEngine;
  hud: HudSnapshot;
  layout: TouchButtonLayout[];
  language: Language;
  opacity: number;
  scale: number;
  leftHanded: boolean;
}

const BUTTON_LABELS: Record<TouchButtonLayout['id'], string> = {
  fire: 'FIRE',
  ads: 'ADS',
  jump: 'JUMP',
  slide: 'SLIDE',
  crouch: 'CRCH',
  reload: 'RLD',
  swap: 'SWAP',
  grenade: 'FRAG',
  fury: 'FURY',
};

export function TouchControls({
  engine,
  hud,
  layout,
  language,
  opacity,
  scale,
  leftHanded,
}: TouchProps) {
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyCenterRef = useRef<{ x: number; y: number; maxR: number } | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const firePointerId = useRef<number | null>(null);
  const lastFireLook = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const resetAllTouch = useCallback(() => {
    joyPointerId.current = null;
    lookPointerId.current = null;
    firePointerId.current = null;
    joyCenterRef.current = null;
    setJoyActive(false);
    setJoyKnob({ x: 0, y: 0 });
    setSprinting(false);
    engine.input.setTouchMove(0, 0, false);
    engine.input.setTouchFire(false);
    engine.input.clearAll();
  }, [engine]);

  // Reset joystick, look drag, and fire trigger whenever leaving active play (e.g. upgrade picker opens)
  useEffect(() => {
    if (hud.screen !== 'playing') {
      resetAllTouch();
    }
  }, [hud.screen, resetAllTouch]);

  // Global safety net against dropped pointer captures, tab switches, or OS gestures
  useEffect(() => {
    const onGlobalEnd = (e: PointerEvent) => {
      if (e.pointerId === joyPointerId.current) {
        joyPointerId.current = null;
        joyCenterRef.current = null;
        setJoyActive(false);
        setJoyKnob({ x: 0, y: 0 });
        setSprinting(false);
        engine.input.setTouchMove(0, 0, false);
      }
      if (e.pointerId === lookPointerId.current) {
        lookPointerId.current = null;
      }
      if (e.pointerId === firePointerId.current) {
        firePointerId.current = null;
        engine.input.setTouchFire(false);
      }
    };
    const onBlur = () => resetAllTouch();
    const onVis = () => {
      if (document.hidden) resetAllTouch();
    };
    window.addEventListener('pointerup', onGlobalEnd);
    window.addEventListener('pointercancel', onGlobalEnd);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerup', onGlobalEnd);
      window.removeEventListener('pointercancel', onGlobalEnd);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [engine, resetAllTouch]);

  // Portrait rotate overlay on mobile
  if (hud.isPortrait && hud.isTouchDevice) {
    const t = STRINGS[language];
    return (
      <div className="fixed inset-0 z-50 bg-[#0b0f14] flex flex-col items-center justify-center p-6 text-center">
        <RotateCw size={44} className="text-[#e52d3c] mb-4" />
        <h2 className="font-display font-extrabold text-3xl tracking-wider text-[#eef4f8]">
          {t.rotateTitle}
        </h2>
        <p className="text-sm text-[#93a3b5] mt-2">{t.rotateDesc}</p>
      </div>
    );
  }

  if (hud.screen !== 'playing' || !hud.isTouchDevice) return null;

  const t = STRINGS[language];
  const joySize = Math.max(108, Math.round(124 * scale));
  const knobSize = Math.max(42, Math.round(48 * scale));

  const updateJoyFromPointer = (clientX: number, clientY: number) => {
    const center = joyCenterRef.current;
    if (!center) return;
    const dx = clientX - center.x;
    const dy = clientY - center.y;
    const maxR = center.maxR;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    setJoyKnob({ x: nx, y: ny });
    const ratio = clamped / maxR;
    const sp = ratio > 0.85 && ny < -10;
    setSprinting(sp);
    engine.input.setTouchMove(nx / maxR, -ny / maxR, sp);
  };

  const handleZoneDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.screen !== 'playing') return;
    let hitJoystick = false;
    if (joyPointerId.current === null && joyBaseRef.current) {
      const rect = joyBaseRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const hitRadius = rect.width * 0.5;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) <= hitRadius) {
        hitJoystick = true;
        joyPointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture errors on synthetic pointers
        }
        joyCenterRef.current = {
          x: cx,
          y: cy,
          maxR: Math.max(36, rect.width * 0.38),
        };
        setJoyActive(true);
        updateJoyFromPointer(e.clientX, e.clientY);
      }
    }
    if (!hitJoystick && lookPointerId.current === null) {
      lookPointerId.current = e.pointerId;
      lastLook.current = { x: e.clientX, y: e.clientY };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
    }
  };

  const handleZoneMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (hud.screen !== 'playing') return;
    if (e.pointerId === joyPointerId.current && joyCenterRef.current) {
      updateJoyFromPointer(e.clientX, e.clientY);
    } else if (e.pointerId === lookPointerId.current) {
      const dx = e.clientX - lastLook.current.x;
      const dy = e.clientY - lastLook.current.y;
      lastLook.current = { x: e.clientX, y: e.clientY };
      engine.input.addTouchLook(dx, dy);
    }
  };

  const handleZoneUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId === joyPointerId.current) {
      joyPointerId.current = null;
      joyCenterRef.current = null;
      setJoyActive(false);
      setJoyKnob({ x: 0, y: 0 });
      setSprinting(false);
      engine.input.setTouchMove(0, 0, false);
    } else if (e.pointerId === lookPointerId.current) {
      lookPointerId.current = null;
    }
  };

  const handleButtonDown = (id: TouchButtonLayout['id'], e: React.PointerEvent<HTMLButtonElement>) => {
    if (hud.screen !== 'playing') return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    if (id === 'fire') {
      firePointerId.current = e.pointerId;
      lastFireLook.current = { x: e.clientX, y: e.clientY };
      engine.input.setTouchFire(true);
    } else if (id === 'ads') {
      engine.input.toggleTouchAds();
    } else if (id === 'crouch') {
      engine.input.toggleTouchCrouch();
    } else {
      engine.input.triggerAction(id);
    }
  };

  const handleButtonMove = (id: TouchButtonLayout['id'], e: React.PointerEvent<HTMLButtonElement>) => {
    if (hud.screen !== 'playing') return;
    if (id === 'fire' && e.pointerId === firePointerId.current) {
      const dx = e.clientX - lastFireLook.current.x;
      const dy = e.clientY - lastFireLook.current.y;
      lastFireLook.current = { x: e.clientX, y: e.clientY };
      engine.input.addTouchLook(dx, dy);
    }
  };

  const handleButtonUp = (id: TouchButtonLayout['id'], e: React.PointerEvent<HTMLButtonElement>) => {
    if (id === 'fire' && e.pointerId === firePointerId.current) {
      firePointerId.current = null;
      engine.input.setTouchFire(false);
    }
  };

  const handleToggleGyro = async (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    await engine.toggleGyro();
  };

  return (
    <div className="fixed inset-0 z-30 pointer-events-none safe-pad touch-none select-none">
      {/* Full-screen invisible joystick + look drag layer */}
      <div
        className="absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={handleZoneDown}
        onPointerMove={handleZoneMove}
        onPointerUp={handleZoneUp}
        onPointerCancel={handleZoneUp}
        onLostPointerCapture={handleZoneUp}
      />

      {/* Quick Gyro Toggle Button beside Pause/Mute cluster */}
      <button
        onPointerDown={handleToggleGyro}
        style={{ opacity }}
        className={`pointer-events-auto fixed top-2.5 left-[96px] h-9 px-2.5 gd-panel-sm flex items-center gap-1.5 text-[10px] font-display font-bold tracking-wider ${
          hud.gyroActive
            ? 'border-[#22d3ee] text-[#22d3ee] bg-[#22d3ee]/16'
            : 'text-[#93a3b5]'
        }`}
      >
        <TouchIcon id="gyro" size={16} />
        <span>{t.gyro}</span>
      </button>

      {/* Fixed-position analog joystick (never floats or jumps to touch point) */}
      <div
        ref={joyBaseRef}
        className="fixed rounded-full border-2 flex items-center justify-center pointer-events-none"
        style={{
          width: joySize,
          height: joySize,
          bottom: '12%',
          opacity: joyActive ? Math.min(1, opacity + 0.15) : opacity * 0.85,
          ...(leftHanded ? { right: '7%' } : { left: '7%' }),
          borderColor: sprinting
            ? '#22d3ee'
            : joyActive
              ? 'rgba(238,244,248,0.68)'
              : 'rgba(238,244,248,0.38)',
          background: 'rgba(11,15,20,0.34)',
        }}
      >
        <div
          className="absolute rounded-full border border-white/15 pointer-events-none"
          style={{ width: joySize * 0.56, height: joySize * 0.56 }}
        />
        <div
          className="rounded-full transition-colors duration-75"
          style={{
            width: knobSize,
            height: knobSize,
            background: sprinting
              ? '#22d3ee'
              : joyActive
                ? 'rgba(238,244,248,0.9)'
                : 'rgba(238,244,248,0.62)',
            transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
          }}
        />
      </div>

      {/* Action Buttons with distinctive custom SVG tactical icons */}
      {layout.map((btn) => {
        const px = Math.max(56, Math.round(btn.size * scale));
        const isFire = btn.id === 'fire';
        const isFury = btn.id === 'fury';
        const isSlide = btn.id === 'slide';
        const isGrenade = btn.id === 'grenade';
        const furyReady = hud.furyCharge >= 1 && !hud.furyActive;
        const onCooldown = isSlide && hud.slideCooldown > 0.05;

        const posStyle: React.CSSProperties = {
          width: px,
          height: px,
          bottom: `${btn.y}%`,
          opacity:
            isFury && !furyReady && !hud.furyActive
              ? opacity * 0.42
              : onCooldown
                ? opacity * 0.52
                : opacity,
          ...(leftHanded ? { left: `${btn.x}%` } : { right: `${btn.x}%` }),
        };

        return (
          <button
            key={btn.id}
            style={posStyle}
            onPointerDown={(e) => handleButtonDown(btn.id, e)}
            onPointerMove={(e) => handleButtonMove(btn.id, e)}
            onPointerUp={(e) => handleButtonUp(btn.id, e)}
            onPointerCancel={(e) => handleButtonUp(btn.id, e)}
            className={`pointer-events-auto fixed rounded-full flex flex-col items-center justify-center gap-0.5 font-display font-bold tracking-wider border-2 active:scale-95 ${
              isFire
                ? 'bg-[#e52d3c]/78 border-[#ff707c] text-white'
                : isFury && furyReady
                  ? 'bg-[#22d3ee]/90 border-white text-[#0b0f14]'
                  : btn.id === 'ads' && hud.isAds
                    ? 'bg-[#22d3ee]/78 border-white text-[#0b0f14]'
                    : btn.id === 'crouch' && hud.isCrouching
                      ? 'bg-[#22d3ee]/78 border-white text-[#0b0f14]'
                      : isGrenade && hud.grenades > 0
                        ? 'bg-[#1a261e]/78 border-[#22c55e]/80 text-[#86efac]'
                        : 'bg-[#0b0f14]/70 border-white/40 text-[#eef4f8]'
            }`}
          >
            <TouchIcon id={btn.id} size={isFire ? 30 : 22} />
            <span className="text-[9px] leading-none">
              {isGrenade ? `${BUTTON_LABELS[btn.id]} ${hud.grenades}` : BUTTON_LABELS[btn.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
