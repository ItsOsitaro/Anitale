import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { UserRound, Check, X } from 'lucide-react';
import { useSiteLang } from './i18n.js';
import { useUser, userApi } from './user.jsx';
import { formatNumber } from './lib/digits.js';

const PersonLink = ({ person }) => (
  <Link className="social-person" to={`/user/${encodeURIComponent(person.username)}`}>
    {person.avatarUrl ? <img src={person.avatarUrl} alt="" /> : <span className="social-person__fallback" aria-hidden="true"><UserRound /></span>}
    <span dir="ltr">{person.username}</span>
  </Link>
);

export function FriendsPage() {
  const { t, lang } = useSiteLang();
  const { username = '' } = useParams();
  const [state, setState] = useState({ loading: true, friends: [], total: 0, failed: false });
  useEffect(() => {
    let active = true;
    userApi.friends(username).then((data) => active && setState({ loading: false, friends: data.friends || [], total: data.total || 0, failed: false }))
      .catch(() => active && setState({ loading: false, friends: [], total: 0, failed: true }));
    return () => { active = false; };
  }, [username]);
  return <main className="social-page"><header><h1>{t('friendListTitle', { username })}</h1><span>{formatNumber(state.total, lang)}</span></header>
    {state.loading && <p role="status">{t('communityLoading')}</p>}{state.failed && <p role="alert">{t('authGenericError')}</p>}
    {!state.loading && !state.failed && !state.friends.length && <p>{t('friendListEmpty')}</p>}
    <div className="social-people">{state.friends.map((person) => <PersonLink key={person.username} person={person} />)}</div>
  </main>;
}

export function IncomingFriendRequests() {
  const { t } = useSiteLang();
  const [requests, setRequests] = useState([]);
  const [error, setError] = useState('');
  const load = () => userApi.friendRequests().then((data) => setRequests(data.requests || [])).catch(() => setError(t('authGenericError')));
  useEffect(() => { load(); }, []);
  const respond = async (person, accept) => { try { await userApi.respondFriendRequest(person.username, accept); setRequests((current) => current.filter((entry) => entry.username !== person.username)); } catch { setError(t('authGenericError')); } };
  return <section className="social-card"><h2>{t('friendRequests')}</h2>{error && <p role="alert">{error}</p>}{!requests.length && !error && <p>{t('friendRequestsEmpty')}</p>}{requests.map((person) => <div className="social-request" key={person.username}><PersonLink person={person} /><button type="button" onClick={() => respond(person, true)} aria-label={t('friendAccept')}><Check /></button><button type="button" onClick={() => respond(person, false)} aria-label={t('friendReject')}><X /></button></div>)}</section>;
}

export function FriendAction({ profile, friendState, onStateChange }) {
  const { t } = useSiteLang();
  const user = useUser();
  const [busy, setBusy] = useState(false);
  if (user.me?.username?.toLowerCase() === profile.username.toLowerCase()) return null;
  if (!user.me) return <div className="profile-social-actions"><a href="#profile-comments">{t('commentAction')}</a><button type="button" disabled title={t('messagesDisabledHint')}>{t('messageAction')}</button><Link to="/login">{t('friendRequestAction')}</Link></div>;
  const status = friendState?.status || 'none';
  const act = async (action) => {
    setBusy(true);
    try {
      const result = action === 'request' ? await userApi.friendRequest(profile.username) : await userApi.respondFriendRequest(profile.username, action === 'accept');
      onStateChange(result);
    } catch { /* the disabled state remains safe; page refresh can retry */ }
    finally { setBusy(false); }
  };
  if (status === 'friends') return <div className="profile-social-actions"><button type="button" disabled title={t('messagesDisabledHint')}>{t('messageAction')}</button><button type="button" disabled={busy} onClick={async () => { setBusy(true); try { onStateChange(await userApi.removeFriend(profile.username)); } finally { setBusy(false); } }}>{t('friendRemove')}</button><a href="#profile-comments">{t('commentAction')}</a></div>;
  if (status === 'incoming') return <div className="profile-social-actions"><a href="#profile-comments">{t('commentAction')}</a><button type="button" disabled title={t('messagesDisabledHint')}>{t('messageAction')}</button><button type="button" disabled={busy} onClick={() => act('accept')}>{t('friendAccept')}</button><button type="button" className="profile-social-actions__secondary" disabled={busy} onClick={() => act('reject')}>{t('friendReject')}</button></div>;
  return <div className="profile-social-actions"><a href="#profile-comments">{t('commentAction')}</a><button type="button" disabled title={t('messagesDisabledHint')}>{t('messageAction')}</button><button type="button" disabled={busy || status === 'outgoing'} onClick={() => act('request')}>{status === 'outgoing' ? t('friendRequestSent') : t('friendRequestAction')}</button></div>;
}

export function ProfileComments({ username, canComment, viewerName, isOwner }) {
  const { t } = useSiteLang();
  const [state, setState] = useState({ comments: [], failed: false });
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => userApi.profileComments(username).then((data) => setState({ comments: data.comments || [], failed: false })).catch(() => setState({ comments: [], failed: true }));
  useEffect(() => { load(); }, [username]);
  const submit = async (event) => {
    event.preventDefault(); if (!body.trim() || busy) return;
    setBusy(true);
    try { await userApi.addProfileComment(username, body); setBody(''); await load(); }
    catch { setState((current) => ({ ...current, failed: true })); }
    finally { setBusy(false); }
  };
  const remove = async (id) => { try { await userApi.deleteProfileComment(username, id); setState((current) => ({ ...current, comments: current.comments.filter((item) => item.id !== id) })); } catch { /* reload on navigation */ } };
  return <section id="profile-comments" className="social-card profile-comments"><h2>{t('commentAction')}</h2>
    {state.failed && <p role="alert">{t('authGenericError')}</p>}
    {canComment && <form onSubmit={submit}><label htmlFor="profileCommentText">{t('profileCommentLabel')}</label><textarea id="profileCommentText" maxLength={1000} value={body} onChange={(event) => setBody(event.target.value)} /><button type="submit" disabled={busy || !body.trim()}>{busy ? t('saving') : t('commentPost')}</button></form>}
    {!canComment && !isOwner && <p>{t('commentLoginHint')}</p>}
    {!state.comments.length && !state.failed && <p>{t('profileCommentsEmpty')}</p>}
    {state.comments.map((comment) => <article key={comment.id}><PersonLink person={comment.author} /><p>{comment.body}</p><time>{new Date(comment.createdAt.replace(' ', 'T') + 'Z').toLocaleString()}</time>{(isOwner || comment.author.username === viewerName) && <button type="button" onClick={() => remove(comment.id)}>{t('commentDelete')}</button>}</article>)}
  </section>;
}

export function ProfileSidebar({ profile, friendState, onStateChange, friends, friendCount, profileCounts = {}, isOwner, canComment, viewerName }) {
  const { t, lang } = useSiteLang();
  const links = [
    ['profileStatsLabel', null], ['profileHistoryLabel', null], ['profileFavoritesLabel', null],
  ];
  const placeholders = [
    ['profileForumPosts', 0], ['reviewsTitle', profileCounts.reviews ?? 0],
    ['profileRecommendations', profileCounts.recommendations ?? 0], ['profileInterestStacks', profileCounts.stacks ?? 0],
    ['profileBlogPosts', 0], ['clubs', 0],
  ];
  const rows = [
    ['profileLastOnline', profile.lastOnlineAt ? new Date(`${profile.lastOnlineAt.replace(' ', 'T')}Z`).toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-GB') : ''],
    ['profileGender', profile.gender], ['profileBirthday', profile.birthday], ['profileLocation', profile.location],
    ['dashJoined', profile.joinedAt ? new Date(profile.joinedAt).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB') : ''],
  ].filter(([, value]) => value);
  const displayValue = (key, value) => (key === 'profileGender' ? t(({ female: 'genderFemale', male: 'genderMale', nonbinary: 'genderNonbinary', unspecified: 'genderUnspecified' })[value] || 'profileValueUnknown') : key === 'profileBirthday' ? new Date(`${value}T00:00:00`).toLocaleDateString(lang === 'fa' ? 'fa-IR' : 'en-GB') : value);
  return <aside className="profile-sidebar" aria-label={t('profileOf', { username: profile.username })}>
    <section className="profile-avatar-card panel">
      {profile.avatarUrl ? <img className="profile-avatar-card__image" src={profile.avatarUrl} alt={profile.username} /> : <div className="profile-avatar-card__fallback" aria-label={t('profileValueUnknown')}><span aria-hidden="true"><UserRound /></span></div>}
      <h1>{profile.username}</h1>
    </section>
    {!isOwner && <section className="profile-social-card panel"><FriendAction profile={profile} friendState={friendState} onStateChange={onStateChange} /></section>}
    {rows.length > 0 && <section className="profile-meta-card panel">{rows.map(([key, value]) => <div key={key}>{key === 'dashJoined' ? <span>{t('dashJoined', { date: value })}</span> : <><strong>{t(key)}</strong><span>{displayValue(key, value)}</span></>}</div>)}</section>}
    <section className="profile-links-card panel"><nav aria-label={t('profileSections')}>{links.map(([key]) => <span key={key}>{t(key)}</span>)}</nav></section>
    <section className="profile-links-card panel">{placeholders.map(([key, value]) => <div key={key}><span>{t(key)}</span><b>{formatNumber(value, lang)}</b></div>)}</section>
    <section className="profile-friends-card panel"><header><h2>{t('profileFriends')}</h2><Link to={`/user/${encodeURIComponent(profile.username)}/friends`}>{t('profileFriendsAll')} ({formatNumber(friendCount, lang)})</Link></header>
      <div>{friends.slice(0, 10).map((person) => <Link key={person.username} to={`/user/${encodeURIComponent(person.username)}`} title={person.username} aria-label={person.username}>{person.avatarUrl ? <img src={person.avatarUrl} alt="" /> : <span className="profile-friend-fallback"><UserRound /></span>}</Link>)}</div>
      {!friends.length && <p>{t('friendListEmpty')}</p>}
    </section>
    {profile.socialLinks?.length > 0 && <section className="profile-links-card panel"><h2>{t('profileAlsoAt')}</h2>{profile.socialLinks.slice(0, 5).map((item) => <a key={`${item.label}-${item.url}`} href={item.url} target="_blank" rel="noopener noreferrer">{item.label}</a>)}</section>}
    <section className="profile-links-card panel"><h2>{t('profileRss')}</h2>{['profileRssAnime', 'profileRssAnimeEpisodes', 'profileRssManga', 'profileRssMangaChapters', 'profileRssBlog'].map((key) => <span key={key} aria-disabled="true">{t(key)}</span>)}</section>
    <ProfileComments username={profile.username} canComment={canComment} viewerName={viewerName} isOwner={isOwner} />
  </aside>;
}
