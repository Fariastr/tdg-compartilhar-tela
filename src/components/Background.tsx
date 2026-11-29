import LightRays from './LightRays'
import Particles from './Particles'

type Props = {
  compact?: boolean
}

export function Background({ compact = false }: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className={`absolute inset-0 ${compact ? 'opacity-60' : 'opacity-90'}`}>
        <LightRays
          raysOrigin="top-center"
          raysColor="#9a8dff"
          raysSpeed={0.55}
          lightSpread={0.78}
          rayLength={2.7}
          rayDensity={1.15}
          tilt={-7}
          raySharpness={0.28}
          glow={0.48}
          haze={0.24}
          atmosphere={0.85}
          intensity={compact ? 0.62 : 0.95}
          followMouse
          mouseInfluence={0.12}
          cursorShadow
          clickPulse
          noiseAmount={0.02}
          distortion={0.35}
          intro
          opacity={0.92}
          maxDevicePixelRatio={1.25}
        />
      </div>

      <div className={`absolute inset-0 ${compact ? 'opacity-50' : 'opacity-80'}`}>
        <Particles
          particleCount={compact ? 80 : 150}
          particleSpread={11}
          speed={0.14}
          particleColors={['#b3a9ff', '#8ec5ff', '#ffffff']}
          particleBaseSize={70}
          sizeRandomness={0.95}
          cameraDistance={18}
          glow={0.5}
          twinkle={0.42}
          connections
          connectionDistance={115}
          hoverEffect="parallax"
          hoverRadius={150}
          clickBurst
          drift="up"
          driftSpeed={0.45}
          intro
          opacity={0.72}
          pixelRatio={1.25}
        />
      </div>

      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,transparent_30%,rgba(4,5,12,0.72)_100%)]" />
    </div>
  )
}
