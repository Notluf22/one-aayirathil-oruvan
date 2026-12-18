export function DisplayStyles() {
  return (
    <style>{`
      @keyframes display-shimmer {
        0% {
          background-position: -200% center;
        }
        100% {
          background-position: 200% center;
        }
      }

      @keyframes display-beam-sway {
        0%, 100% {
          transform: rotate(-12deg) scaleY(1);
          opacity: 0.22;
        }
        50% {
          transform: rotate(10deg) scaleY(1.08);
          opacity: 0.36;
        }
      }

      @keyframes display-beam-sway-reverse {
        0%, 100% {
          transform: rotate(14deg) scaleY(1.04);
          opacity: 0.18;
        }
        50% {
          transform: rotate(-8deg) scaleY(0.96);
          opacity: 0.32;
        }
      }

      @keyframes display-eq-bar {
        0%, 100% {
          transform: scaleY(0.22);
        }
        50% {
          transform: scaleY(1);
        }
      }

      @keyframes display-score-pop {
        0% {
          transform: scale(1);
        }
        35% {
          transform: scale(1.22);
        }
        100% {
          transform: scale(1);
        }
      }

      @keyframes display-overlay-in {
        0% {
          opacity: 0;
          transform: scale(0.94);
        }
        100% {
          opacity: 1;
          transform: scale(1);
        }
      }

      @keyframes display-buzz-flash {
        0% {
          opacity: 0.9;
        }
        100% {
          opacity: 0;
        }
      }

      @keyframes display-particle-float {
        0% {
          transform: translateY(105vh) translateX(0) rotate(0deg) scale(0.7);
          opacity: 0;
        }
        12% {
          opacity: 0.85;
        }
        85% {
          opacity: 0.65;
        }
        100% {
          transform: translateY(-12vh) translateX(28px) rotate(240deg) scale(1.1);
          opacity: 0;
        }
      }

      @keyframes display-danger-pulse {
        0%, 100% {
          box-shadow: 0 0 24px rgba(239, 68, 68, 0.45);
        }
        50% {
          box-shadow: 0 0 46px rgba(239, 68, 68, 0.9);
        }
      }

      @keyframes display-emerald-ring {
        0%, 100% {
          box-shadow: 0 0 28px rgba(16, 185, 129, 0.45), inset 0 0 24px rgba(16, 185, 129, 0.18);
        }
        50% {
          box-shadow: 0 0 54px rgba(16, 185, 129, 0.8), inset 0 0 36px rgba(16, 185, 129, 0.3);
        }
      }

      @keyframes display-armed-pulse {
        0%, 100% {
          box-shadow: 0 0 18px rgba(46, 139, 255, 0.35), 0 0 36px rgba(245, 184, 46, 0.2);
          opacity: 0.92;
        }
        50% {
          box-shadow: 0 0 34px rgba(46, 139, 255, 0.72), 0 0 56px rgba(245, 184, 46, 0.38);
          opacity: 1;
        }
      }

      .display-gold-shimmer {
        background: linear-gradient(
          110deg,
          #c98412 0%,
          #f5b82e 26%,
          #fff5c0 48%,
          #f5b82e 68%,
          #c98412 100%
        );
        background-size: 220% auto;
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: display-shimmer 5.5s linear infinite;
      }

      .display-beam-left {
        animation: display-beam-sway 11s ease-in-out infinite;
      }

      .display-beam-right {
        animation: display-beam-sway-reverse 13s ease-in-out infinite;
      }

      .display-eq-bar {
        transform-origin: bottom center;
        animation: display-eq-bar 0.85s ease-in-out infinite;
      }

      .display-score-pop {
        animation: display-score-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .display-overlay-in {
        animation: display-overlay-in 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      }

      .display-buzz-flash {
        animation: display-buzz-flash 0.65s ease-out forwards;
      }

      .display-particle {
        animation: display-particle-float linear infinite;
      }

      .display-danger-pulse {
        animation: display-danger-pulse 0.85s ease-in-out infinite;
      }

      .display-emerald-ring {
        animation: display-emerald-ring 1.8s ease-in-out infinite;
      }

      .display-armed-pulse {
        animation: display-armed-pulse 1.6s ease-in-out infinite;
      }
    `}</style>
  );
}
