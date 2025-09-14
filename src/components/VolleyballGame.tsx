'use client'

import { Canvas } from '@react-three/fiber'
import { OrbitControls, Text, Box, Plane, Sphere } from '@react-three/drei'
import { useRef, useState, useEffect } from 'react'
import * as THREE from 'three'

// Official volleyball court dimensions (in meters)
const COURT_LENGTH = 18  // 18 meters
const COURT_WIDTH = 9    // 9 meters
const NET_HEIGHT = 2.43  // 2.43 meters for men's volleyball
const ATTACK_LINE_DISTANCE = 3  // 3 meters from center line
const LINE_WIDTH = 0.05  // 5cm line width

// Volleyball Court Component
function VolleyballCourt() {
  return (
    <group>
      {/* Free zone around court (3m on all sides) - base layer */}
      <Plane
        args={[COURT_LENGTH + 6, COURT_WIDTH + 6]}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.01, 0]}
      >
        <meshStandardMaterial color="#8FBC8F" />
      </Plane>

      {/* Court Floor - orange only inside the lines */}
      <Plane
        args={[COURT_WIDTH - LINE_WIDTH, COURT_LENGTH - LINE_WIDTH]}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
      >
        <meshStandardMaterial color="#D2691E" />
      </Plane>

      {/* Court Lines */}
      {/* End lines (across the width at each end) */}
      <Box args={[COURT_WIDTH, 0.01, LINE_WIDTH]} position={[0, 0.005, -COURT_LENGTH/2]}>
        <meshStandardMaterial color="white" />
      </Box>
      <Box args={[COURT_WIDTH, 0.01, LINE_WIDTH]} position={[0, 0.005, COURT_LENGTH/2]}>
        <meshStandardMaterial color="white" />
      </Box>

      {/* Side lines (along the length) */}
      <Box args={[LINE_WIDTH, 0.01, COURT_LENGTH]} position={[-COURT_WIDTH/2, 0.005, 0]}>
        <meshStandardMaterial color="white" />
      </Box>
      <Box args={[LINE_WIDTH, 0.01, COURT_LENGTH]} position={[COURT_WIDTH/2, 0.005, 0]}>
        <meshStandardMaterial color="white" />
      </Box>

      {/* Center line (divides court in half across width) */}
      <Box args={[COURT_WIDTH, 0.01, LINE_WIDTH]} position={[0, 0.005, 0]}>
        <meshStandardMaterial color="white" />
      </Box>

      {/* Attack lines (3m from center line on each side) */}
      <Box args={[COURT_WIDTH, 0.01, LINE_WIDTH/2]} position={[0, 0.005, -ATTACK_LINE_DISTANCE]}>
        <meshStandardMaterial color="white" />
      </Box>
      <Box args={[COURT_WIDTH, 0.01, LINE_WIDTH/2]} position={[0, 0.005, ATTACK_LINE_DISTANCE]}>
        <meshStandardMaterial color="white" />
      </Box>
    </group>
  )
}

// Volleyball Net Component
function VolleyballNet() {
  const POST_HEIGHT = 2.55  // 2.55m high posts (official)
  const NET_WIDTH = 9.5     // 9.5m wide net (extends beyond sidelines)
  const NET_ACTUAL_HEIGHT = 1.0  // 1m tall net surface
  const POST_OFFSET = (COURT_WIDTH / 2) + 0.15  // Posts 15cm outside sidelines

  return (
    <group>
      {/* Net Posts - positioned at center line, extending beyond sidelines */}
      <Box args={[0.05, POST_HEIGHT, 0.05]} position={[-POST_OFFSET, POST_HEIGHT/2, 0]}>
        <meshStandardMaterial color="#2C2C2C" />
      </Box>
      <Box args={[0.05, POST_HEIGHT, 0.05]} position={[POST_OFFSET, POST_HEIGHT/2, 0]}>
        <meshStandardMaterial color="#2C2C2C" />
      </Box>

      {/* Net main surface - runs across court width at center line (Z=0) */}
      <Plane
        args={[NET_WIDTH, NET_ACTUAL_HEIGHT]}
        position={[0, NET_HEIGHT - (NET_ACTUAL_HEIGHT/2), 0]}
        rotation={[0, 0, 0]}
      >
        <meshStandardMaterial
          color="#FFFFFF"
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </Plane>

      {/* Net mesh pattern - vertical lines (running up and down) */}
      {Array.from({ length: 20 }, (_, i) => (
        <Box
          key={`v-${i}`}
          args={[0.005, NET_ACTUAL_HEIGHT, 0.005]}
          position={[(-NET_WIDTH/2) + (i * NET_WIDTH/19), NET_HEIGHT - (NET_ACTUAL_HEIGHT/2), 0]}
        >
          <meshStandardMaterial color="#000000" />
        </Box>
      ))}

      {/* Net mesh pattern - horizontal lines (running left to right) */}
      {Array.from({ length: 11 }, (_, i) => (
        <Box
          key={`h-${i}`}
          args={[NET_WIDTH, 0.005, 0.005]}
          position={[0, (NET_HEIGHT - NET_ACTUAL_HEIGHT) + (i * NET_ACTUAL_HEIGHT/10), 0]}
        >
          <meshStandardMaterial color="#000000" />
        </Box>
      ))}

      {/* Top tape (white stripe at top of net) */}
      <Box args={[NET_WIDTH, 0.05, 0.01]} position={[0, NET_HEIGHT + 0.025, 0]}>
        <meshStandardMaterial color="#FFFFFF" />
      </Box>
    </group>
  )
}

// Volleyball Component
function Volleyball({
  position = [0, 1.2, -9.5],
  onCallResult,
  onFirstServe
}: {
  position?: [number, number, number]
  onCallResult?: (result: 'IN' | 'OUT' | null) => void
  onFirstServe?: () => void
}) {
  const ballRef = useRef<THREE.Mesh>(null)
  const [ballPosition, setBallPosition] = useState<[number, number, number]>(position)
  const [velocity, setVelocity] = useState<[number, number, number]>([0, 0, 0])
  const [isMoving, setIsMoving] = useState(false)
  const [landedTime, setLandedTime] = useState<number | null>(null)
  const [callResult, setCallResult] = useState<'IN' | 'OUT' | null>(null)
  const [hasCalledResult, setHasCalledResult] = useState(false)
  const [hasServed, setHasServed] = useState(false)
  const BALL_RADIUS = 0.105  // Official volleyball circumference 65-67cm, radius ~10.5cm
  const GRAVITY = -9.81 // m/s²
  const GROUND_Y = BALL_RADIUS // Ball radius above ground
  const BOUNCE_DAMPING = 0.6 // Energy loss on bounce (60% retained)
  const MIN_BOUNCE_VELOCITY = 1 // Minimum velocity to continue bouncing
  // Court dimensions (from constants above)
  const COURT_LENGTH = 18  // 18 meters
  const COURT_WIDTH = 9    // 9 meters

  // Animation loop for ball physics
  useEffect(() => {
    if (!isMoving) return

    const animate = () => {
      setBallPosition(prev => {
        const [x, y, z] = prev
        const [vx, vy, vz] = velocity

        const newX = x + vx * 0.016 // 60fps ~= 0.016s per frame
        let newY = y + vy * 0.016
        const newZ = z + vz * 0.016

        // Update velocity (gravity and air resistance)
        let newVx = vx * 0.99 // slight air resistance
        let newVy = vy + GRAVITY * 0.016 // gravity
        let newVz = vz * 0.99 // slight air resistance

        // Check if ball hits ground and bounce
        if (newY <= GROUND_Y && newVy < 0) {
          newY = GROUND_Y
          newVy = -newVy * BOUNCE_DAMPING // Bounce with energy loss
          newVx *= 0.8 // Friction on ground contact
          newVz *= 0.8 // Friction on ground contact

          // Make IN/OUT call immediately on first ground contact
          if (!hasCalledResult) {
            const isInX = Math.abs(newX) <= COURT_WIDTH / 2  // Within court width (4.5m from center)
            const isInZ = newZ >= -COURT_LENGTH / 2 && newZ <= COURT_LENGTH / 2  // Within court length (9m each side)
            const result = (isInX && isInZ) ? 'IN' : 'OUT'
            setCallResult(result)
            onCallResult?.(result)
            setHasCalledResult(true)

            // Start 1-second timer for ball reset after first ground touch
            setLandedTime(Date.now())
            console.log(`Ball FIRST TOUCH on ground at (${newX.toFixed(2)}, ${newZ.toFixed(2)}) - ${result}. Starting 0.5-second reset timer.`)
          }

          // Stop bouncing if velocity is too low
          if (Math.abs(newVy) < MIN_BOUNCE_VELOCITY) {
            newVy = 0
          }
        }

        setVelocity([newVx, newVy, newVz])

        // Check if ball has settled (very low velocities and on ground)
        const totalVelocity = Math.abs(newVx) + Math.abs(newVy) + Math.abs(newVz)
        if (totalVelocity < 0.5 && newY <= GROUND_Y + 0.05) {
          setIsMoving(false)
        }

        return [newX, newY, newZ]
      })
    }

    const interval = setInterval(animate, 16) // ~60fps
    return () => clearInterval(interval)
  }, [isMoving, velocity, landedTime])

  // Auto-hide IN/OUT text after 1 second
  useEffect(() => {
    if (!callResult) return

    const hideTimer = setTimeout(() => {
      setCallResult(null)
      onCallResult?.(null)
    }, 1000) // 1 second

    return () => clearTimeout(hideTimer)
  }, [callResult, onCallResult])

  // Auto-reset ball 1 second after first ground contact
  useEffect(() => {
    if (!landedTime) return

    console.log('Ball reset timer started, will reset in 0.5 seconds')

    const resetTimer = setTimeout(() => {
      console.log('Ball auto-reset triggered after 0.5 seconds')
      setBallPosition(position)
      setVelocity([0, 0, 0])
      setIsMoving(false)
      setLandedTime(null)
      setHasCalledResult(false)
      // Don't clear call result here - let the text timer handle it
    }, 500) // 0.5 seconds

    return () => clearTimeout(resetTimer)
  }, [landedTime, position])

  const handleBallClick = (event: THREE.Event) => {
    event.stopPropagation()

    // If ball is already moving or has landed, reset to starting position
    if (isMoving || ballPosition[1] <= GROUND_Y + 0.1 || landedTime) {
      setBallPosition(position)
      setVelocity([0, 0, 0])
      setIsMoving(false)
      setLandedTime(null)
      setCallResult(null)
      setHasCalledResult(false)
      onCallResult?.(null)
      return
    }

    // Get touch/click position relative to screen center
    const clientX = (event as any).clientX || (event as any).touches?.[0]?.clientX || window.innerWidth / 2
    const clientY = (event as any).clientY || (event as any).touches?.[0]?.clientY || window.innerHeight / 2

    const mouse = new THREE.Vector2()
    mouse.x = (clientX / window.innerWidth) * 2 - 1
    mouse.y = -(clientY / window.innerHeight) * 2 + 1

    // Calculate serve direction and power based on touch/click position
    const power = 18 + Math.abs(mouse.x) * 8 // Slightly higher power for mobile
    const angle = Math.PI / 5 + Math.abs(mouse.y) * (Math.PI / 15) // 36-48 degree angle

    // Determine serve direction (always serve toward the opposite court - positive Z direction)
    const direction = 1 // Always serve from back court toward front court
    const horizontalDirection = mouse.x * 1.5 // Reduced side spin for easier mobile control

    // Calculate initial velocity
    const vx = horizontalDirection * power * 0.3
    const vy = Math.sin(angle) * power
    const vz = direction * Math.cos(angle) * power

    // Track first serve to hide tips
    if (!hasServed) {
      setHasServed(true)
      onFirstServe?.()
    }

    console.log('Ball served with velocity:', [vx, vy, vz])
    setVelocity([vx, vy, vz])
    setIsMoving(true)
  }

  return (
    <group onClick={handleBallClick}>
      {/* Main volleyball sphere - yellow base */}
      <Sphere ref={ballRef} args={[BALL_RADIUS, 16, 16]} position={ballPosition}>
        <meshStandardMaterial
          color="#FFD700"
          roughness={0.8}
          metalness={0.0}
        />
      </Sphere>

      {/* Smaller blue panels on the ball surface */}
      {Array.from({ length: 3 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 3
        return (
          <Sphere
            key={`blue-${i}`}
            args={[BALL_RADIUS * 1.003, 8, 8]} // Smaller radius
            position={ballPosition}
            rotation={[0, angle, Math.PI / 6]}
          >
            <meshStandardMaterial
              color="#1E40AF"
              roughness={0.8}
              metalness={0.0}
              transparent
              opacity={0.7}
            />
          </Sphere>
        )
      })}

      {/* Alternating smaller blue panels */}
      {Array.from({ length: 3 }, (_, i) => {
        const angle = (i * Math.PI * 2) / 3 + Math.PI / 3
        return (
          <Sphere
            key={`blue-alt-${i}`}
            args={[BALL_RADIUS * 1.006, 8, 8]} // Smaller radius
            position={ballPosition}
            rotation={[0, angle, -Math.PI / 6]}
          >
            <meshStandardMaterial
              color="#1E40AF"
              roughness={0.8}
              metalness={0.0}
              transparent
              opacity={0.7}
            />
          </Sphere>
        )
      })}
    </group>
  )
}

// Environment Components
function Environment() {
  return (
    <group>
      {/* Ground (larger area around court) */}
      <Plane
        args={[60, 40]}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 0]}
      >
        <meshStandardMaterial color="#228B22" />
      </Plane>

      {/* Sky dome */}
      <Sphere args={[200]} position={[0, 0, 0]}>
        <meshBasicMaterial color="#87CEEB" side={THREE.BackSide} />
      </Sphere>
    </group>
  )
}

// First Person Controls Component
function FirstPersonControls() {
  const [keys, setKeys] = useState({
    w: false,
    a: false,
    s: false,
    d: false,
    space: false
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (key in keys) {
        setKeys(prev => ({ ...prev, [key]: true }))
      }
      if (key === ' ') {
        setKeys(prev => ({ ...prev, space: true }))
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (key in keys) {
        setKeys(prev => ({ ...prev, [key]: false }))
      }
      if (key === ' ') {
        setKeys(prev => ({ ...prev, space: false }))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [])

  return null
}

// UI Overlay Component
function UIOverlay({ showTips = true }: { showTips?: boolean }) {
  return (
    <div className="absolute top-4 left-4 z-10 bg-black bg-opacity-80 rounded-lg p-3 text-white max-w-xs">
      <h1 className="text-lg font-bold mb-2">🏐 Mobile Volleyball</h1>
      {showTips && (
        <div className="text-xs space-y-1">
          <div>📱 Touch Ball: Serve volleyball</div>
          <div>🔄 Touch moving/landed ball: Reset</div>
          <div>⏰ Ball auto-resets 0.5 seconds after landing</div>
          <div>🎯 Service from behind baseline</div>
          <div>📍 Touch position affects serve:</div>
          <div className="text-xs ml-3">• Center: Straight serve</div>
          <div className="text-xs ml-3">• Left/Right: Angled serve</div>
          <div className="text-xs ml-3">• Top/Bottom: Power control</div>
        </div>
      )}
    </div>
  )
}

// Force Selection Bar Component
function ForceBar({
  force,
  onForceChange
}: {
  force: number
  onForceChange: (force: number) => void
}) {
  const handleBarClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const y = event.clientY - rect.top
    const percentage = 1 - (y / rect.height) // Invert so top = 100%, bottom = 0%
    const newForce = Math.max(0.1, Math.min(1, percentage)) // Clamp between 0.1 and 1
    onForceChange(newForce)
  }

  const handleBarTouch = (event: React.TouchEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const touch = event.touches[0]
    const y = touch.clientY - rect.top
    const percentage = 1 - (y / rect.height) // Invert so top = 100%, bottom = 0%
    const newForce = Math.max(0.1, Math.min(1, percentage)) // Clamp between 0.1 and 1
    onForceChange(newForce)
  }

  return (
    <div className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10">
      <div className="flex flex-col items-center">
        <div className="text-white text-xs mb-2 font-bold">FORCE</div>
        <div
          className="w-8 h-64 bg-gray-800 bg-opacity-80 rounded-full border-2 border-white cursor-pointer relative"
          onClick={handleBarClick}
          onTouchStart={handleBarTouch}
          onTouchMove={handleBarTouch}
        >
          {/* Force level indicator */}
          <div
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-red-500 via-yellow-500 to-green-500 rounded-full transition-all duration-200"
            style={{ height: `${force * 100}%` }}
          />
          {/* Current force marker */}
          <div
            className="absolute w-10 h-1 bg-white rounded-full border border-black transform -translate-x-1"
            style={{ bottom: `${force * 100}%`, transform: 'translateX(-20%) translateY(50%)' }}
          />
        </div>
        <div className="text-white text-xs mt-2 font-bold">
          {Math.round(force * 100)}%
        </div>
      </div>
    </div>
  )
}

// Call Result Display Component
function CallResultDisplay({ result }: { result: 'IN' | 'OUT' | null }) {
  if (!result) return null

  return (
    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20">
      <div className={`text-6xl font-bold px-8 py-4 rounded-lg ${
        result === 'IN'
          ? 'bg-green-600 text-white'
          : 'bg-red-600 text-white'
      } shadow-2xl animate-bounce`}>
        {result}
      </div>
    </div>
  )
}

// Main Game Component
export default function VolleyballGame() {
  const [callResult, setCallResult] = useState<'IN' | 'OUT' | null>(null)
  const [showTips, setShowTips] = useState(true)

  const handleFirstServe = () => {
    setShowTips(false)
  }

  return (
    <div className="w-full h-screen relative">
      <UIOverlay showTips={showTips} />
      <CallResultDisplay result={callResult} />

      <Canvas
        camera={{
          position: [0, 1.5, -11],  // Much closer to the ball for mobile view
          fov: 85,
          near: 0.1,
          far: 500
        }}
      >
        {/* Lighting */}
        <ambientLight intensity={0.3} />
        <directionalLight
          position={[10, 10, 5]}
          intensity={1}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <pointLight position={[0, 5, 0]} intensity={0.5} />

        {/* Scene Components */}
        <Environment />
        <VolleyballCourt />
        <VolleyballNet />
        <Volleyball onCallResult={setCallResult} onFirstServe={handleFirstServe} />

        {/* Camera Controls - Limited for mobile */}
        <OrbitControls
          enablePan={false}
          enableZoom={true}
          enableRotate={false}
          minDistance={2}
          maxDistance={15}
          target={[0, 1, -9.5]}
        />

        {/* Physics and Controls */}
        <FirstPersonControls />

        {/* Grid helper for development - 1m squares */}
        <gridHelper args={[40, 40]} position={[0, 0.01, 0]} />
      </Canvas>
    </div>
  )
}