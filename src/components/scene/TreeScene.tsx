import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGLTF, OrbitControls, Center, Bounds } from '@react-three/drei'

function Tree() {
  const { scene } = useGLTF('/src/assets/tree.glb')
  return (
    <Bounds fit observe margin={0.85}>
      <Center>
        <primitive object={scene} />
      </Center>
    </Bounds>
  )
}

export default function TreeScene() {
  return (
    <Canvas
      camera={{ position: [0, 0, 5], fov: 45 }}
      gl={{ antialias: true, alpha: true }}
      style={{ background: 'transparent' }}
    >
      <ambientLight intensity={3} color="#ffffff" />
      <directionalLight position={[5, 8, 5]} intensity={3} color="#ffffff" />
      <directionalLight position={[-5, 3, -3]} intensity={1.5} color="#d4e8d0" />
      <directionalLight position={[0, -3, 5]} intensity={1} color="#f5f1e8" />

      <Suspense fallback={null}>
        <Tree />
      </Suspense>

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.6}
      />
    </Canvas>
  )
}