import { useEffect, useRef } from 'react';

export function BackgroundAnimation() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let animationId: number;
    let particles: Particle[] = [];
    const noiseScale = 0.003;
    const flowSpeed = 0.4;
    const particleCount = 500;

    class Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
      size: number;

      constructor(canvas: HTMLCanvasElement) {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = 0;
        this.vy = 0;
        this.life = Math.random() * 200 + 100;
        this.maxLife = this.life;
        this.size = Math.random() * 1.5 + 0.5;
      }

      update(canvas: HTMLCanvasElement, noiseFn: (x: number, y: number, z: number) => number) {
        const angle = noiseFn(
          this.x * noiseScale,
          this.y * noiseScale,
          Date.now() * 0.00001
        ) * Math.PI * 2 * 2;

        const forceX = Math.cos(angle) * flowSpeed;
        const forceY = Math.sin(angle) * flowSpeed;

        this.vx = this.vx * 0.9 + forceX * 0.1;
        this.vy = this.vy * 0.9 + forceY * 0.1;

        this.x += this.vx;
        this.y += this.vy;
        this.life--;

        if (this.life <= 0 || this.x < -10 || this.x > canvas.width + 10 || this.y < -10 || this.y > canvas.height + 10) {
          this.reset(canvas);
        }
      }

      reset(canvas: HTMLCanvasElement) {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.vx = 0;
        this.vy = 0;
        this.life = Math.random() * 200 + 100;
        this.maxLife = this.life;
      }

      display(ctx: CanvasRenderingContext2D) {
        const alpha = Math.min(1, this.life / (this.maxLife * 0.3)) * 0.15;
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        const speedNorm = Math.min(1, speed / 2);

        const r = Math.round(217 + (106 - 217) * speedNorm);
        const g = Math.round(119 + (155 - 119) * speedNorm);
        const b = Math.round(87 + (204 - 87) * speedNorm);

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.fill();
      }
    }

    // Simple noise function (simplified for demo)
    function noise(x: number, y: number, z: number): number {
      const n = Math.sin(x * 12.9898 + y * 78.233 + z * 43.758) * 43758.5453;
      return n - Math.floor(n);
    }

    function init() {
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      particles = [];
      for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle(canvas));
      }

      ctx.fillStyle = '#141413';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      function animate() {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Fade effect
        ctx.fillStyle = 'rgba(20, 20, 19, 0.06)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Update and draw particles
        for (const particle of particles) {
          particle.update(canvas, noise);
          particle.display(ctx);
        }

        animationId = requestAnimationFrame(animate);
      }

      animate();
    }

    init();

    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
        opacity: 0.5,
      }}
    />
  );
}
