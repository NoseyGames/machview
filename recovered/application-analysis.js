// Extracted declarations; references to shared bundle bindings remain unresolved here.
async function rs(t) {
  const e = await fetch(`${n$}${t}`, { headers: i$() });
  if (!e.ok) throw new Error(`TMDB ${e.status}: ${t}`);
  return e.json();
}
function Zh(t, e) {
  return {
    id: String(t.id),
    publicId: e ? `${t.id}-tv` : String(t.id),
    mediaType: e ? "tv" : "movie",
    title: t.title ?? t.name ?? "Untitled",
    description: t.overview ?? "",
    thumbnailUrl: t.poster_path ? `${Ec}${t.poster_path}` : null,
    backdropUrl: t.backdrop_path ? `${Tv}${t.backdrop_path}` : null,
    trailerUrl: null,
    videoUrl: null,
    cloudinaryId: null,
    duration: null,
    releaseYear:
      (t.release_date ?? t.first_air_date)
        ? Number((t.release_date ?? t.first_air_date).split("-")[0])
        : null,
    maturityRating: t.adult ? "R" : "PG-13",
    isTrending: !1,
    isFeatured: !1,
    createdAt: new Date(),
  };
}
async function oj(t, e = 1) {
  if (t === "anime" && e === 1) return l$();
  const n = o$[t];
  if (!n) return [];
  const r = a$.has(t),
    a = n.includes("?") ? `${n}&page=${e}` : `${n}?page=${e}`;
  return ((await rs(a)).results ?? []).map((c) => Zh(c, r));
}
async function Wd(t, e, n = 1) {
  const r = t === "tv" ? "/discover/tv" : "/discover/movie",
    a = e ? `&with_genres=${e}` : "";
  return (
    (await rs(`${r}?language=en-US&sort_by=popularity.desc&page=${n}${a}`)).results ?? []
  ).map((c) => Zh(c, t === "tv"));
}
async function c$(t) {
  return (
    (await rs(`/search/multi?query=${encodeURIComponent(t)}&language=en-US&page=1`)).results ?? []
  )
    .filter((n) => n.media_type === "movie" || n.media_type === "tv")
    .slice(0, 20)
    .map((n) => ({
      id: n.id,
      publicId: n.media_type === "tv" ? `${n.id}-tv` : String(n.id),
      title: n.title ?? n.name ?? "Untitled",
      mediaType: n.media_type,
      posterUrl: n.poster_path ? `${Ec}${n.poster_path}` : null,
      year: (n.release_date ?? n.first_air_date ?? "").split("-")[0] || null,
    }));
}
async function kv(t) {
  const e = await rs(`/collection/${t}?language=en-US`),
    n = (e.parts ?? []).map((r) => Zh(r, !1));
  return (
    n.sort((r, a) => (r.releaseYear ?? 0) - (a.releaseYear ?? 0)),
    {
      id: e.id,
      name: e.name,
      overview: e.overview ?? "",
      posterUrl: e.poster_path ? `${Ec}${e.poster_path}` : null,
      backdropUrl: e.backdrop_path ? `${Tv}${e.backdrop_path}` : null,
      movies: n,
    }
  );
}
async function lj(t, e, n) {
  var b, x, w, S, k, j, T;
  const r = e === "tv" ? "tv" : "movie",
    [a, l, c, d, h] = await Promise.all([
      rs(`/${r}/${t}?language=en-US`),
      rs(`/${r}/${t}/images?include_image_language=en,null`),
      rs(`/${r}/${t}/videos?language=en-US`),
      rs(`/${r}/${t}/credits?language=en-US`),
      rs(`/${r}/${t}/recommendations?language=en-US&page=1`),
    ]),
    f =
      (b = l == null ? void 0 : l.logos) == null
        ? void 0
        : b.find((A) => A.iso_639_1 === "en" && A.file_path),
    g =
      ((x = c == null ? void 0 : c.results) == null
        ? void 0
        : x.find((A) => A.site === "YouTube" && A.type === "Trailer" && A.official)) ??
      ((w = c == null ? void 0 : c.results) == null
        ? void 0
        : w.find((A) => A.site === "YouTube" && A.type === "Trailer"));
  let y = null;
  return (
    e === "tv" &&
      n &&
      (y =
        ((S = (await rs(`/tv/${t}/season/${n}?language=en-US`)).episodes) == null
          ? void 0
          : S.map((C) => ({
              id: C.id,
              number: C.episode_number,
              name: C.name,
              overview: C.overview,
              airDate: C.air_date,
              runtime: C.runtime,
              stillUrl: C.still_path ? `${Ec}${C.still_path}` : null,
            }))) ?? null),
    {
      logoUrl: f ? `${PE}${f.file_path}` : null,
      trailerKey: (g == null ? void 0 : g.key) ?? null,
      title: (a == null ? void 0 : a.title) ?? (a == null ? void 0 : a.name) ?? null,
      overview: (a == null ? void 0 : a.overview) ?? null,
      backdropUrl: a != null && a.backdrop_path ? `${Tv}${a.backdrop_path}` : null,
      posterUrl: a != null && a.poster_path ? `${PE}${a.poster_path}` : null,
      releaseYear:
        (
          (a == null ? void 0 : a.release_date) ??
          (a == null ? void 0 : a.first_air_date) ??
          ""
        ).split("-")[0] || null,
      runtime: (a == null ? void 0 : a.runtime) ?? null,
      voteAverage: (a == null ? void 0 : a.vote_average) ?? null,
      genres: (a == null ? void 0 : a.genres) ?? [],
      seasons:
        ((k = a == null ? void 0 : a.seasons) == null
          ? void 0
          : k.filter((A) => A.season_number > 0)) ?? null,
      numberOfSeasons: (a == null ? void 0 : a.number_of_seasons) ?? null,
      cast:
        ((j = d == null ? void 0 : d.cast) == null
          ? void 0
          : j
              .slice(0, 12)
              .map((A) => ({
                id: A.id,
                name: A.name,
                character: A.character,
                profileUrl: A.profile_path ? `${s$}${A.profile_path}` : null,
              }))) ?? [],
      related:
        ((T = h == null ? void 0 : h.results) == null
          ? void 0
          : T.slice(0, 12).map((A) => ({
              id: A.id,
              title: A.title ?? A.name,
              posterUrl: A.poster_path ? `${Ec}${A.poster_path}` : null,
              mediaType: A.media_type ?? e,
            }))) ?? [],
      episodes: y,
    }
  );
}
function w7(t, e, n, r = 1, a = 1, l = 0) {
  const c = r,
    d = a;
  switch (t) {
    case "vidstuck":
      return e === "movie"
        ? `https://vidstuck.cc/embed/movie/${n}`
        : `https://vidstuck.cc/embed/tv/${n}/${c}/${d}`;
    case "flaxmovies":
      return e === "movie"
        ? `https://flaxmovies.xyz/embed/movie/${n}`
        : `https://flaxmovies.xyz/embed/tv/${n}/${c}/${d}`;
    case "vixsrc":
      return e === "movie" ? `https://vixsrc.to/movie/${n}` : `https://vixsrc.to/tv/${n}/${c}/${d}`;
    case "moviesapi":
      return e === "movie"
        ? `https://moviesapi.to/movie/${n}`
        : `https://moviesapi.to/tv/${n}/${c}/${d}`;
    case "vidlove":
      return e === "movie"
        ? `https://player.vidlove.cc/embed/movie/${n}`
        : `https://player.vidlove.cc/embed/tv/${n}/${c}/${d}`;
    case "vidfast":
      return e === "movie"
        ? `https://vidfast.vc/movie/${n}`
        : `https://vidfast.vc/tv/${n}/${c}/${d}`;
    case "cinesrc":
      return e === "movie"
        ? `https://cinesrc.st/embed/movie/${n}?color=%23e5e1d8`
        : `https://cinesrc.st/embed/tv/${n}?s=${c}&e=${d}&color=%23e5e1d8`;
    case "vidrift":
      return e === "movie"
        ? `https://embed.vidrift.net/embed/movie/${n}`
        : `https://embed.vidrift.net/embed/tv/${n}/${c}/${d}`;
    case "vidbolt":
      return e === "movie"
        ? `https://vidbolt.st/movie/${n}`
        : `https://vidbolt.st/tv/${n}/${c}/${d}`;
    case "cinezo":
      return e === "movie"
        ? `https://player.cinezo.live/embed/movie/${n}`
        : `https://player.cinezo.live/embed/tv/${n}/${c}/${d}`;
    case "filmu":
      return e === "movie"
        ? `https://embed.filmu.in/movie/${n}`
        : `https://embed.filmu.in/tv/${n}/${c}/${d}`;
    case "vares":
      return e === "movie" ? `https://vares.app/movie/${n}` : `https://vares.app/tv/${n}/${c}/${d}`;
    case "vidgod":
      return e === "movie"
        ? `https://vidgod.net/movie/${n}`
        : `https://vidgod.net/tv/${n}/${c}/${d}`;
    case "videasy":
      return e === "movie"
        ? `https://player.videasy.net/movie/${n}`
        : `https://player.videasy.net/tv/${n}/${c}/${d}?nextEpisode=true&autoplayNextEpisode=true&episodeSelector=true&overlay=true&color=e5e1d8`;
    case "vidcore":
      return `${e === "movie" ? `https://vidcore.net/movie/${n}` : `https://vidcore.net/tv/${n}/${c}/${d}`}?theme=%23e5e1d8`;
    case "cinemaos":
      return e === "movie"
        ? `https://cinemaos.tech/player/${n}?theme=e5e1d8`
        : `https://cinemaos.tech/player/${n}/${c}/${d}?theme=e5e1d8`;
    case "vidnest":
      return e === "movie"
        ? `https://vidnest.fun/movie/${n}`
        : `https://vidnest.fun/tv/${n}/${c}/${d}`;
    case "mapple":
      return e === "movie"
        ? `https://mapple.uk/watch/movie/${n}`
        : `https://mapple.uk/watch/tv/${n}-${c}-${d}`;
    case "vidlink":
      return e === "movie"
        ? `https://vidlink.pro/movie/${n}`
        : `https://vidlink.pro/tv/${n}/${c}/${d}`;
    case "vidking":
      return e === "movie"
        ? `https://www.vidking.net/embed/movie/${n}`
        : `https://www.vidking.net/embed/tv/${n}/${c}/${d}`;
    case "vidsrcsu":
      return e === "movie"
        ? `https://vidsrc.su/movie/${n}?autoplay=true&colour=e5e1d8&backbutton=https://vidsrc.su/&logo=https://vidsrc.su/logo.png`
        : `https://vidsrc.su/tv/${n}/${c}/${d}?autoplay=true&colour=e5e1d8&backbutton=https://vidsrc.su/&logo=https://vidsrc.su/logo.png`;
    case "vaplayer":
      return e === "movie"
        ? `https://vaplayer.ru/embed/movie/${n}?skin=netflix&color=ff0000`
        : `https://vaplayer.ru/embed/tv/${n}/${c}/${d}?skin=netflix&color=ff0000`;
    case "vidsrcme":
      return e === "movie"
        ? `https://vidsrc.me/embed/movie?tmdb=${n}`
        : `https://vidsrc.me/embed/tv?tmdb=${n}&season=${c}&episode=${d}`;
    case "1embed":
      return e === "movie"
        ? `https://1embed.cc/embed/movie/${n}`
        : `https://1embed.cc/embed/tv/${n}/${c}/${d}`;
    case "vidsuper":
      return e === "movie"
        ? `https://vidsuper.net/movie/${n}`
        : `https://vidsuper.net/tv/${n}/${c}/${d}`;
    case "moonflix":
      return e === "movie"
        ? `https://player.moonflix.website/movie/${n}`
        : `https://player.moonflix.website/tv/${n}/${c}/${d}`;
    case "vidvault":
      return e === "movie"
        ? `https://vidvault.to/movie/${n}`
        : `https://vidvault.to/tv/${n}/${c}/${d}`;
    case "vidrock":
      return e === "movie"
        ? `https://vidrock.net/movie/${n}`
        : `https://vidrock.net/tv/${n}/${c}/${d}`;
    case "vidora":
      return e === "movie" ? `https://vidora.ac/movie/${n}` : `https://vidora.ac/tv/${n}/${c}/${d}`;
    case "embedwave":
      return e === "movie"
        ? `https://embedwave.cc/embed/movie/${n}`
        : `https://embedwave.cc/embed/tv/${n}/${c}/${d}`;
    case "autoembed":
      return e === "movie"
        ? `https://autoembed.me/movie/tmdb/${n}`
        : `https://autoembed.me/tv/tmdb/${n}-${c}-${d}`;
    case "bingeapi":
      return e === "movie"
        ? `https://bingeapi.st/embed/movie/${n}?theme=dark&color=e5e1d8`
        : `https://bingeapi.st/embed/tv/${n}/${c}/${d}?theme=dark&color=e5e1d8`;
    case "screenscape":
      return e === "movie"
        ? `https://nxsha.screenscape.me/embed?tmdb=${n}&type=movie&lan=eng`
        : `https://nxsha.screenscape.me/embed?tmdb=${n}&type=tv&s=${c}&e=${d}&lan=eng`;
    case "pstream":
      return e === "movie"
        ? `https://embed.pstream.cfd/movie/${n}`
        : `https://embed.pstream.cfd/tv/${n}/${c}/${d}`;
    case "viduki1":
      return e === "movie"
        ? `https://viduki.net/1/movie/${n}?color=e5e1d8`
        : `https://viduki.net/1/tv/${n}/${c}/${d}?color=e5e1d8`;
    case "viduki2":
      return e === "movie"
        ? `https://viduki.net/2/movie/${n}?color=e5e1d8`
        : `https://viduki.net/2/tv/${n}/${c}/${d}?color=e5e1d8`;
    case "viduki3":
      return e === "movie"
        ? `https://viduki.net/3/movie/${n}?color=e5e1d8`
        : `https://viduki.net/3/tv/${n}/${c}/${d}?color=e5e1d8`;
    case "vidyst":
      return e === "movie" ? `https://vidy.st/movie/${n}` : `https://vidy.st/tv/${n}/${c}/${d}`;
    case "vidzee":
      return e === "movie"
        ? `https://player.vidzee.wtf/embed/movie/${n}`
        : `https://player.vidzee.wtf/embed/tv/${n}/${c}/${d}`;
    case "vidspark":
      return e === "movie"
        ? `https://vidspark.to/movie/${n}`
        : `https://vidspark.to/tv/${n}/${c}/${d}`;
    case "vidlux":
      return e === "movie"
        ? `https://vidlux.site/embed/movie/${n}`
        : `https://vidlux.site/embed/tv/${n}/${c}/${d}`;
    case "vidflixclub":
      return e === "movie"
        ? `https://vidflix.club/movie/${n}`
        : `https://vidflix.club/tv/${n}/${c}/${d}`;
    case "superembed":
      return e === "movie"
        ? `https://multiembed.mov/?video_id=${n}&tmdb=1`
        : `https://multiembed.mov/?video_id=${n}&tmdb=1&s=${c}&e=${d}`;
    case "vidsrc":
      return e === "movie"
        ? `https://vidsrc.to/embed/movie/${n}`
        : `https://vidsrc.to/tv/${n}/${c}/${d}`;
    case "primesrc":
      return e === "movie"
        ? `https://primesrc.me/embed/movie?tmdb=${n}`
        : `https://primesrc.me/embed/tv?tmdb=${n}&season=${c}&episode=${d}`;
    case "vidrock-mirror":
      return e === "movie"
        ? `https://vidrock.to/movie/${n}`
        : `https://vidrock.to/tv/${n}/${c}/${d}`;
    case "vidbolt-mirror":
      return e === "movie"
        ? `https://vidbolt.xyz/movie/${n}`
        : `https://vidbolt.xyz/tv/${n}/${c}/${d}`;
    case "vidsrcme-mirror":
      return e === "movie"
        ? `https://vidsrcme.ru/embed/movie?tmdb=${n}`
        : `https://vidsrcme.ru/embed/tv?tmdb=${n}&season=${c}&episode=${d}`;
    default:
      return `https://player.cinezo.live/embed/movie/${n}`;
  }
}
function I7() {
  return m.jsxs(m.Fragment, {
    children: [
      m.jsx(HL, {}),
      m.jsxs(KR, {
        children: [
          m.jsxs(Mt, {
            element: m.jsx(bP, {}),
            children: [
              m.jsx(Mt, { path: "/", element: m.jsx(u7, {}) }),
              m.jsx(Mt, { path: "/movies", element: m.jsx(g7, {}) }),
              m.jsx(Mt, { path: "/tv", element: m.jsx(y7, {}) }),
              m.jsx(Mt, { path: "/bookmarks", element: m.jsx(N7, {}) }),
              m.jsx(Mt, { path: "/history", element: m.jsx(O7, {}) }),
              m.jsx(Mt, { path: "/discover", element: m.jsx(L7, {}) }),
              m.jsx(Mt, { path: "/lists/:id", element: m.jsx(P7, {}) }),
              m.jsx(Mt, { path: "/collection/:slug", element: m.jsx(z7, {}) }),
              m.jsx(Mt, { path: "/search", element: m.jsx(b7, {}) }),
              m.jsx(Mt, { path: "/dmca", element: m.jsx(T7, {}) }),
              m.jsx(Mt, { path: "/terms", element: m.jsx(k7, {}) }),
              m.jsx(Mt, { path: "/privacy", element: m.jsx(j7, {}) }),
              m.jsx(Mt, { path: "/install", element: m.jsx(C7, {}) }),
              m.jsx(Mt, { path: "/settings", element: m.jsx($7, {}) }),
              m.jsx(Mt, { path: "*", element: m.jsx(Tj, {}) }),
            ],
          }),
          m.jsx(Mt, { path: "/watch/:movieId", element: m.jsx(_7, {}) }),
          m.jsx(Mt, { path: "/auth", element: m.jsx(U7, {}) }),
        ],
      }),
    ],
  });
}
