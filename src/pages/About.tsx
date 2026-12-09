import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '../components/layout/Page'
import { PageHero } from '../components/layout/PageHero'
import { Kicker, NextUp, SectionHead } from '../components/ui/Bits'
import { useFx } from '../lib/fx'
import { BRAND, DELHI, EVENT_CITIES, EVENT_TOTALS, GROUP_PHOTO, PUNE, shotDate } from '../data/site'

const DO = [
  { who: 'For companies', title: 'Sponsorships that fit', line: 'We find hackathons that match your audience, city and budget, then set up the sponsorship: tracks, judging, booths or workshops.', to: '/partner', cta: 'Sponsor an event' },
  { who: 'For organisers', title: 'Partners for your event', line: 'Student teams running independent hackathons get sponsors and support through Genesis. You keep running your event.', to: '/collaborate', cta: 'Collaborate with us' },
  { who: 'Our own series', title: 'Hackers Occupied', line: `Our own hackathon series, one city at a time. Next: ${DELHI.where}, ${DELHI.when}.`, to: DELHI.path, cta: 'See Hackers Occupied Delhi 2027' },
]

/** How Genesis works, in its own words. Each line restates a rule from /values or a fact from the archive. */
const HOW = [
  ['Organisers keep their event', 'When we partner on a hackathon, its own team runs it. We bring sponsors and support; they keep the stage.'],
  ['One city at a time', `Hackers Occupied is our own series. ${PUNE.shortWhere} hosted the last one in August 2026; ${DELHI.where} is next.`],
  ['Judged on what gets built', 'At events we run, judges score what a team built during the event, not the pitch deck.'],
  ['Numbers we can back up', `We publish figures we can source. Every one of the ${EVENT_TOTALS.events} events in our archive lists the role Genesis played.`],
]

export default function About() {
  const ref = useRef<HTMLDivElement>(null)
  useFx(ref)
  return (
    <Page>
      <div ref={ref}>
        <PageHero
          title={'About\n*Genesis.*'}
          lead={BRAND.description}
        />
        <section className="wide-photo">
          <div className="frame parallax-box" data-fx="img">
            <img src={GROUP_PHOTO.src} alt={GROUP_PHOTO.alt} width={GROUP_PHOTO.width} height={GROUP_PHOTO.height} data-parallax="0.16" />
          </div>
          <p className="wrap frame__cap mono">
            <span>{GROUP_PHOTO.caption}</span>
            <span>{shotDate(GROUP_PHOTO)}</span>
          </p>
        </section>
        <section className="section theme-ink" data-theme="ink">
          <div className="wrap">
            <Kicker n="01">What we do</Kicker>
            <p className="bigtext display display--light" data-fx="scrub-words">
              Companies want to meet student developers. Student hackathons need sponsors. Genesis sits between the two, <em className="serif">and runs its own hackathons too.</em>
            </p>
            <div className="tri" data-fx="stagger">
              {DO.map((d, i) => (
                <Link key={d.title} to={d.to} className="tri__card" data-cursor="Open">
                  <span className="mono faint">
                    0{i + 1} · {d.who}
                  </span>
                  <h3 className="tri__title display">{d.title}</h3>
                  <p>{d.line}</p>
                  <span className="tri__cta mono">{d.cta} →</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section className="section">
          <div className="wrap">
            <SectionHead n="02" kicker="How Genesis works" title="What we *hold to*" intro={<>{EVENT_TOTALS.events} events across {EVENT_CITIES.length} cities so far. The full rules are on <Link className="ul" to="/values">how we run events</Link>.</>} />
            <div className="rows" data-fx="stagger">
              {HOW.map(([t, line], i) => (
                <div key={t} className="row row--3">
                  <span className="row__n mono">0{i + 1}</span>
                  <h3 className="row__title">{t}</h3>
                  <p className="row__meta">{line}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="section section--tight theme-paper2">
          <div className="wrap">
            <SectionHead n="03" kicker="Keep going" title="More about *Genesis*" />
            <div className="morelinks" data-fx="stagger">
              {[
                ['/team', 'Meet the team'],
                ['/partner', 'Partner with us'],
                ['/values', 'How we run events'],
                ['/events', 'Events archive'],
                ['/gallery', 'Gallery'],
              ].map(([to, label]) => (
                <Link key={to} to={to} className="morelinks__a display">
                  {label} <span aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <NextUp />
      </div>
    </Page>
  )
}
