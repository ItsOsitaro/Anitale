import React, { useEffect, useState } from 'react';
import { useSiteLang } from './i18n.js';
import { useUser, userApi } from './user.jsx';
import { UserRound } from 'lucide-react';

const emptyLink = () => ({ label: '', url: '' });

export default function ProfileSettingsCard() {
  const { t } = useSiteLang();
  const user = useUser();
  const [fields, setFields] = useState({ gender: '', birthday: '', location: '', socialLinks: [] });
  const [state, setState] = useState({ busy: false, error: '', saved: false });
  const [avatarBusy, setAvatarBusy] = useState(false);
  useEffect(() => {
    setFields({ gender: user.me.gender || '', birthday: user.me.birthday || '', location: user.me.location || '', socialLinks: user.me.socialLinks || [] });
  }, [user.me]);
  if (!user.me) return null;
  const setLink = (index, key, value) => setFields((current) => ({
    ...current,
    socialLinks: current.socialLinks.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
  }));
  const save = async (event) => {
    event.preventDefault();
    setState({ busy: true, error: '', saved: false });
    try {
      const links = fields.socialLinks.filter((item) => item.label.trim() && item.url.trim());
      const result = await userApi.updateProfileDetails({ ...fields, socialLinks: links });
      user.setMe((current) => ({ ...current, ...result.user }));
      setState({ busy: false, error: '', saved: true });
    } catch { setState({ busy: false, error: t('authGenericError'), saved: false }); }
  };
  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    try { const result = await userApi.uploadAvatar(file); user.setMe((current) => ({ ...current, ...result.user })); }
    catch { setState((current) => ({ ...current, error: t('avatarUploadError') })); }
    finally { setAvatarBusy(false); event.target.value = ''; }
  };
  return <section className="auth-card profile-settings-card" aria-labelledby="profileSettingsHeading">
    <h1 id="profileSettingsHeading">{t('profileSettingsTitle')}</h1>
    <div className="profile-settings-avatar">{user.me.avatarUrl ? <img src={user.me.avatarUrl} alt="" /> : <span className="profile-friend-fallback" aria-hidden="true"><UserRound /></span>}<label>{avatarBusy ? t('saving') : t('profileAvatarUpload')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={avatarBusy} /></label></div>
    <form onSubmit={save}>
      <div className="auth-field"><label htmlFor="profile-gender">{t('profileGender')}</label><select id="profile-gender" value={fields.gender} onChange={(event) => setFields((current) => ({ ...current, gender: event.target.value }))}><option value="">{t('profileValueUnknown')}</option><option value="female">{t('genderFemale')}</option><option value="male">{t('genderMale')}</option><option value="nonbinary">{t('genderNonbinary')}</option><option value="unspecified">{t('genderUnspecified')}</option></select></div>
      <div className="auth-field"><label htmlFor="profile-birthday">{t('profileBirthday')}</label><input id="profile-birthday" type="date" value={fields.birthday} onChange={(event) => setFields((current) => ({ ...current, birthday: event.target.value }))} /></div>
      <div className="auth-field"><label htmlFor="profile-location">{t('profileLocation')}</label><input id="profile-location" maxLength={100} value={fields.location} onChange={(event) => setFields((current) => ({ ...current, location: event.target.value }))} /></div>
      <fieldset className="profile-social-link-editor"><legend>{t('profileAlsoAt')} · {t('profileSocialLimit')}</legend>{fields.socialLinks.map((item, index) => <div key={index}><input aria-label={t('profileLinkName')} maxLength={40} placeholder={t('profileLinkName')} value={item.label} onChange={(event) => setLink(index, 'label', event.target.value)} /><input aria-label={t('profileLinkUrl')} type="url" inputMode="url" placeholder="https://" value={item.url} onChange={(event) => setLink(index, 'url', event.target.value)} /><button type="button" onClick={() => setFields((current) => ({ ...current, socialLinks: current.socialLinks.filter((_, i) => i !== index) }))}>{t('removeFromList')}</button></div>)}{fields.socialLinks.length < 5 && <button type="button" onClick={() => setFields((current) => ({ ...current, socialLinks: [...current.socialLinks, emptyLink()] }))}>{t('profileAddLink')}</button>}</fieldset>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}{state.saved && <p className="auth-ok" role="status">{t('dashSaved')}</p>}
      <button className="auth-submit" type="submit" disabled={state.busy}>{state.busy ? t('saving') : t('dashSaveBio')}</button>
    </form>
  </section>;
}
