import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cinema } from '../data/cinema';
import { useExperience } from './Experience';
gsap.registerPlugin(ScrollTrigger);

/** Native page scroll stays available; only the film is pinned. No wheel interception. */
export default function ScrollJourney({ active = true }: { active?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [nearby, setNearby] = useState(false);
  const [failed, setFailed] = useState(false);
  const { motion } = useExperience();
  useEffect(() => {
    if (!root.current || !motion || !active) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNearby(true); }, { rootMargin:'700px' });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [motion, active]);
  useEffect(() => {
    const video = film.current;
    if (!video || !motion || ready || !active || failed) return;
    // iOS Low Power Mode may defer preload until a touch. Prime the muted
    // decoder in that gesture, then keep the film paused for scroll seeking.
    let pending = false, disposed = false;
    const prime = () => {
      if (pending) return;
      pending = true;
      void video.play().then(() => {
        video.pause();
        if (!disposed) setReady(true);
      }).catch(() => { pending = false; });
    };
    document.addEventListener('touchstart', prime, { passive: true });
    return () => { disposed = true; document.removeEventListener('touchstart', prime); };
  }, [nearby, motion, ready, active, failed]);
  useEffect(() => {
    const video = film.current;
    if (!video || !ready || !motion || !active || failed || !Number.isFinite(video.duration)) return;
    const start = 0;
    const end = Math.max(0, video.duration - 0.06);
    const playhead = { progress: 0 };
    // A paused video can seek once decoded data exists. Never depend on an initial
    // seeked event to enable the controller: iOS may defer that seek indefinitely.
    video.pause();
    const context = gsap.context(() => {
      const timeline = gsap.timeline({scrollTrigger:{trigger:root.current,start:'top top',end:'bottom bottom',scrub:0.25}});
      timeline.to(playhead,{progress:1,duration:1,ease:'none'},0);
      timeline.fromTo('.journey-copy-0',{autoAlpha:1,y:0},{autoAlpha:0,y:-110,duration:.25},0)
        .fromTo('.journey-copy-1',{autoAlpha:0,y:120},{autoAlpha:1,y:0,duration:.2},.25)
        .to('.journey-copy-1',{autoAlpha:0,y:-100,duration:.2},.55)
        .fromTo('.journey-copy-2',{autoAlpha:0,y:110},{autoAlpha:1,y:0,duration:.22},.76);
    },root);
    const tick = () => {
      if (document.hidden || video.readyState < 2 || video.seeking) return;
      const target = start + playhead.progress * (end - start);
      // Coalesce seeks while decoding. The ticker applies the latest position
      // after each seek, including a quick reversal or a jump past the chapter.
      if (Math.abs(video.currentTime-target) > 1/30) video.currentTime = target;
    };
    gsap.ticker.add(tick);
    const refresh = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => { cancelAnimationFrame(refresh); gsap.ticker.remove(tick); context.revert(); };
  },[ready,motion,active,failed]);
  const playable = () => { if (film.current && film.current.readyState >= 2) setReady(true); };
  return <section ref={root} className={`scroll-journey ${!motion || failed ? 'is-still' : ready ? 'is-ready' : 'is-loading'}`} aria-label="From one spark to a universe">
    <div className="journey-sticky">
      <img className="journey-media" src={cinema.journeyPoster} alt="A luminous spark expands through StarrX into a cosmic universe" loading="lazy" />
      {motion && nearby && !failed && <video ref={film} className="journey-media" src={cinema.journeyVideo} muted playsInline preload="auto" poster={cinema.journeyPoster} onLoadedData={playable} onCanPlay={playable} onError={() => { setReady(false); setFailed(true); }} aria-hidden="true" />}
      <div className="journey-shade" />
      <div className="journey-copy journey-copy-0"><p className="cinema-eyebrow">01 / THE SPARK</p><h2>It starts<br />within.</h2><p>One imagination. Seven ways to bring it to life.</p></div>
      <div className="journey-copy journey-copy-1"><p className="cinema-eyebrow">02 / THE EXPANSION</p><h2>Let the idea<br />become a world.</h2><p>Sound, image, technology and a little curiosity.</p></div>
      <div className="journey-copy journey-copy-2"><p className="cinema-eyebrow">03 / MAKE SOMETHING REAL</p><h2>Where will<br />you take it?</h2><a className="st-primary" href="#/world/art">Enter StarrVerse Studios ↗</a><a className="st-secondary" href="#/services">Build with Max ↗</a></div>
      <span className="journey-cue">{motion && ready ? 'SCROLL TO EXPAND ↓' : 'A UNIVERSE OF POSSIBILITIES'}</span>
      <a className="journey-skip" href="#after-journey" onClick={event=>{event.preventDefault();const next=document.getElementById('after-journey');next?.scrollIntoView({behavior:'instant'});next?.focus({preventScroll:true});}}>Skip this chapter ↓</a>
    </div>
  </section>;
}
