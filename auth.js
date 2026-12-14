(function(){
  const GOOGLE_CLIENT_ID='963461360296-2gcabgrvc05o2ajp3i6uvddi8370ck2g.apps.googleusercontent.com';
  const sessionKey='sketchday-session-v1';
  const overlay=document.getElementById('authOverlay');
  const choices=document.getElementById('authChoices');
  const profileSetup=document.getElementById('profileSetup');
  const googleButton=document.getElementById('googleSignIn');
  const guestButton=document.getElementById('guestSignIn');
  const signOutButton=document.getElementById('signOut');
  const backButton=document.getElementById('backToSignIn');
  const previewButton=document.getElementById('previewVoice');
  const googleVoiceControls=document.getElementById('googleVoiceControls');
  const notice=document.getElementById('authNotice');
  const authTitle=document.getElementById('authTitle');
  const authCopy=document.getElementById('authCopy');
  const usernameInput=document.getElementById('profileUsername');
  const ageInput=document.getElementById('profileAge');
  const emailInput=document.getElementById('profileEmail');
  const voiceToggle=document.getElementById('voiceWelcome');
  const voiceStatus=document.getElementById('voiceStatus');
  const profileName=document.getElementById('profileName');
  const profileStatus=document.getElementById('profileStatus');
  const profileInitial=document.getElementById('profileInitial');
  const topAvatar=document.getElementById('topAvatar');
  if(!overlay)return;

  let tokenClient=null;
  let pendingProfile=null;

  function saveSession(session){
    const value=JSON.stringify(session);
    let stored=false;
    try{window.localStorage.setItem(sessionKey,value);stored=true}catch(_error){}
    if(!stored){try{window.sessionStorage.setItem(sessionKey,value)}catch(_error){}}
  }

  function clearSession(){
    for(const name of ['localStorage','sessionStorage']){
      try{window[name].removeItem(sessionKey)}catch(_error){}
    }
  }

  function readSaved(){
    for(const name of ['localStorage','sessionStorage']){
      try{
        const saved=JSON.parse(window[name].getItem(sessionKey)||'null');
        if(saved&&saved.signedIn===true)return saved;
      }catch(_error){}
    }
    return null;
  }

  function hasCompleteProfile(session){
    return Boolean(session&&session.signedIn&&session.username&&Number(session.age)>=1);
  }

  function setProfile(session){
    document.body.dataset.accountMode=session.mode==='google'?'google':'guest';
    if(typeof window.setSketchdayMode==='function')window.setSketchdayMode(document.body.dataset.accountMode);
    const name=session.username||session.name||'Sketchday Artist';
    const status=session.mode==='google'?'Google account':'Guest studio';
    const initial=name.trim().charAt(0).toUpperCase()||'A';
    if(profileName)profileName.textContent=name;
    if(profileStatus)profileStatus.textContent=status;
    if(profileInitial)profileInitial.textContent=initial;
    if(topAvatar)topAvatar.textContent=initial;
    const greeting=document.getElementById('welcomeGreeting');
    if(greeting){
      const flower=document.createElement('span');
      flower.textContent='✿';
      greeting.replaceChildren(document.createTextNode('Hey '+name+', ready to draw? '),flower);
    }
    const todayDate=document.getElementById('todayDate');
    if(todayDate)todayDate.textContent=new Intl.DateTimeFormat(undefined,{weekday:'long',month:'long',day:'numeric'}).format(new Date()).toUpperCase();
  }

  function showApp(session){
    overlay.hidden=true;
    overlay.style.display='none';
    overlay.setAttribute('aria-hidden','true');
    document.body.style.overflow='';
    setProfile(session);
  }

  function resetChoices(){
    if(choices)choices.hidden=false;
    if(profileSetup)profileSetup.hidden=true;
    if(authTitle)authTitle.textContent='Make room to draw.';
    if(authCopy)authCopy.textContent='Save your place and come back to your sketches on this device.';
    if(voiceStatus)voiceStatus.textContent='';
  }

  function showSignIn(){
    resetChoices();
    overlay.hidden=false;
    overlay.style.display='grid';
    overlay.setAttribute('aria-hidden','false');
    document.body.style.overflow='hidden';
  }

  function beginProfileSetup(profile){
    pendingProfile=profile||{mode:'guest',name:''};
    if(choices)choices.hidden=true;
    if(profileSetup)profileSetup.hidden=false;
    if(authTitle)authTitle.textContent='Make it yours.';
    if(authCopy)authCopy.textContent='Choose a username and add a little profile detail.';
    if(usernameInput)usernameInput.value=pendingProfile.username||pendingProfile.name||'';
    if(ageInput)ageInput.value=pendingProfile.age||'';
    if(emailInput)emailInput.value=pendingProfile.email||'';
    const isGoogleLogin=pendingProfile.mode==='google';
    if(googleVoiceControls)googleVoiceControls.hidden=!isGoogleLogin;
    if(voiceToggle)voiceToggle.checked=isGoogleLogin&&pendingProfile.voiceEnabled!==false;
    if(voiceStatus)voiceStatus.textContent='';
    if(usernameInput)usernameInput.focus();
  }

  function speakWelcome(name){
    if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined'){
      if(voiceStatus)voiceStatus.textContent='Voice greetings are not available in this browser.';
      return false;
    }
    const voiceName=name||'artist';
    const utterance=new SpeechSynthesisUtterance('Yay, '+voiceName+'! Your sketchbook is ready! Let’s make something awesome today!');
    const voices=window.speechSynthesis.getVoices();
    const language=(navigator.language||'en-US').split('-')[0].toLowerCase();
    utterance.voice=voices.find(voice=>voice.lang.toLowerCase().startsWith(language))||voices.find(voice=>voice.lang.toLowerCase().startsWith('en'))||null;
    utterance.rate=1.04;
    utterance.pitch=1.2;
    utterance.volume=1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return true;
  }

  function initGoogleClient(){
    if(tokenClient)return true;
    if(!window.google||!window.google.accounts||!window.google.accounts.oauth2)return false;
    tokenClient=window.google.accounts.oauth2.initTokenClient({
      client_id:GOOGLE_CLIENT_ID,
      scope:'openid profile email',
      callback:async function(tokenResponse){
        if(!tokenResponse||!tokenResponse.access_token){
          if(notice){
            notice.textContent='Google sign-in was cancelled or did not complete.';
            notice.hidden=false;
            notice.setAttribute('role','status');
          }
          return;
        }
        let userName='Sketchday Artist';
        let email='';
        try{
          const res=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{
            headers:{Authorization:'Bearer '+tokenResponse.access_token}
          });
          if(res.ok){
            const info=await res.json();
            userName=info.name||info.email||'Sketchday Artist';
            email=info.email||'';
          }
        }catch(_error){}
        beginProfileSetup({mode:'google',name:userName,email:email});
      }
    });
    return true;
  }

  if(googleButton)googleButton.addEventListener('click',function(event){
    event.preventDefault();
    if(notice)notice.hidden=true;
    if(window.location.protocol==='file:'){
      if(notice){
        notice.textContent='Google sign-in cannot run from a file page. Close this tab and open Start Sketchday.bat in your Sketchday folder.';
        notice.hidden=false;
        notice.setAttribute('role','status');
      }
      return;
    }
    if(!initGoogleClient()){
      if(notice){
        notice.textContent=window.location.protocol==='file:'?'Google sign-in needs localhost. Close this tab and launch Start Sketchday.bat from the project folder.':'Google sign-in is still loading. Wait a moment, then try again.';
        notice.hidden=false;
        notice.setAttribute('role','status');
      }
      return;
    }
    tokenClient.requestAccessToken({prompt:''});
  });

  if(guestButton)guestButton.addEventListener('click',function(event){
    event.preventDefault();
    beginProfileSetup({mode:'guest',name:''});
  });

  if(profileSetup)profileSetup.addEventListener('submit',function(event){
    event.preventDefault();
    if(!profileSetup.reportValidity())return;
    const username=usernameInput.value.trim();
    const age=Number(ageInput.value);
    const email=emailInput.value.trim();
    if(!username||!Number.isFinite(age)||age<1||age>120)return;
    const session={
      signedIn:true,
      mode:pendingProfile&&pendingProfile.mode==='google'?'google':'guest',
      name:pendingProfile&&pendingProfile.name?pendingProfile.name:username,
      username:username,
      age:age,
      email:email,
      voiceEnabled:Boolean(pendingProfile&&pendingProfile.mode==='google'&&voiceToggle&&voiceToggle.checked)
    };
    saveSession(session);
    showApp(session);
    if(session.mode==='google'&&session.voiceEnabled)speakWelcome(username);
  });

  if(previewButton)previewButton.addEventListener('click',function(){
    const previewName=usernameInput&&usernameInput.value.trim()||'artist';
    if(speakWelcome(previewName)&&voiceStatus)voiceStatus.textContent='Here’s how the welcome will sound.';
  });

  if(backButton)backButton.addEventListener('click',function(){
    pendingProfile=null;
    resetChoices();
  });

  const existingSession=readSaved();
  if(existingSession&&hasCompleteProfile(existingSession)){
    showApp(existingSession);
  }else{
    showSignIn();
    if(existingSession)beginProfileSetup(existingSession);
  }

  if(signOutButton)signOutButton.addEventListener('click',function(event){
    event.preventDefault();
    clearSession();
    pendingProfile=null;
    showSignIn();
  });
})();