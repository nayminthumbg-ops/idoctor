import React, { useState, useEffect, useRef } from 'react';
import { Monitor, LayoutDashboard, Printer, UserPlus, ArrowRight, CheckCircle2, Volume2, User, Stethoscope, Clock, DoorOpen, Edit, Trash2, SkipForward, AlertCircle, Settings, Image as ImageIcon, Upload, X, Plus, XCircle, History, Search, CalendarDays, BellRing, Phone, FileText, List, Sun, Moon, LogOut, Languages, QrCode } from 'lucide-react';

// --- Firebase Imports ---
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged, signInWithEmailAndPassword, setPersistence, browserLocalPersistence, browserSessionPersistence, signOut } from "firebase/auth";
import { getFirestore, doc, setDoc, updateDoc, collection, onSnapshot, addDoc, deleteDoc } from "firebase/firestore";

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyBtllGIHT5JvnsmadhZeMEEWUniSa_4y-s",
  authDomain: "idoctor-token-system.firebaseapp.com",
  projectId: "idoctor-token-system",
  storageBucket: "idoctor-token-system.firebasestorage.app",
  messagingSenderId: "953238779323",
  appId: "1:953238779323:web:546ff58652ed80d907c09e",
  measurementId: "G-8RXT1VWKE9"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const APP_ID = 'idoctor-clinic-main'; 

export default function App() {
  // --- Auth & Initial State ---
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  // App State - Changed default viewMode to 'tv' based on user request
  const [viewMode, setViewMode] = useState('tv'); 
  const [adminTab, setAdminTab] = useState('dashboard'); 
  
  // Data State
  const [tokens, setTokens] = useState([]);
  const [currentServing, setCurrentServing] = useState(null);
  const [completedTokens, setCompletedTokens] = useState([]);
  const [skippedTokens, setSkippedTokens] = useState([]);
  const [normalServedCount, setNormalServedCount] = useState(0); 

  // Audio State
  const [isAudioEnabled, setIsAudioEnabled] = useState(false);
  const lastAnnouncedTime = useRef(null);
  const audioLangRef = useRef('mm'); 

  // Time State
  const [currentTime, setCurrentTime] = useState('');

  // History & Form State
  const [historyDate, setHistoryDate] = useState(new Date().toISOString().split('T')[0]);
  const [historySearch, setHistorySearch] = useState('');
  const [patientName, setPatientName] = useState('');
  const [diseaseGroup, setDiseaseGroup] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [roomNo, setRoomNo] = useState('');
  const [editingTokenId, setEditingTokenId] = useState(null); 
  const [editingListType, setEditingListType] = useState('waiting'); 

  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsActiveTab, setSettingsActiveTab] = useState('general');
  const [clinicConfig, setClinicConfig] = useState({
    name: 'iDoctor Clinic',
    subtitle: 'လူနာခေါ်ဆိုမှု စနစ်',
    phone: '09-123456789',
    logoType: 'icon', 
    logoImage: null, 
    tickerText: 'ကျေးဇူးပြု၍ မိမိအလှည့်ရောက်မှသာ အခန်းတွင်းသို့ ဝင်ရောက်ပေးပါရန် မေတ္တာရပ်ခံအပ်ပါသည်။ Mask တပ်ဆင်လာရန် မမေ့ပါနှင့်။',
    printPaperSize: '58mm',
    tvDisplayTheme: 'dark', 
    audioLang: 'mm', 
    qrImage: null, // Added state for QR code image
    diseaseOptions: ['အထွေထွေရောဂါ', 'ကလေးရောဂါ', 'သွားနှင့်ခံတွင်း', 'နှလုံးရောဂါ'],
    doctorOptions: ['ဒေါက်တာ အောင်ကျော်', 'ဒေါက်တာ မြမြ', 'ဒေါက်တာ ထွန်းထွန်း'],
    roomOptions: ['အခန်း (၁)', 'အခန်း (၂)', 'အခန်း (၃)']
  });
  const [tempConfig, setTempConfig] = useState({...clinicConfig}); 
  const [newDisease, setNewDisease] = useState('');
  const [newDoctor, setNewDoctor] = useState('');
  const [newRoom, setNewRoom] = useState('');

  // ==========================================
  // CLOCK SYSTEM (Myanmar Time / 12 Hour)
  // ==========================================
  useEffect(() => {
    const updateTime = () => {
      // Using 'en-US' locale with Asia/Yangon timezone to force English numbers and Myanmar Time
      const timeString = new Date().toLocaleTimeString('en-US', { 
        timeZone: 'Asia/Yangon',
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      });
      setCurrentTime(timeString);
    };
    
    updateTime(); // Initial call
    const timerId = setInterval(updateTime, 1000); // Update every second
    
    return () => clearInterval(timerId);
  }, []);

  // ==========================================
  // FIREBASE INITIALIZATION & AUTH LISTENERS
  // ==========================================
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (viewMode === 'tv' && !user && !authLoading) {
      signInAnonymously(auth).catch(err => console.error("TV Auth Error:", err));
    }
  }, [viewMode, user, authLoading]);

  // Data Listeners
  useEffect(() => {
    if (!user) return;

    const pubPath = (name) => collection(db, 'artifacts', APP_ID, 'public', 'data', name);

    const unsubSettings = onSnapshot(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'clinic'), snap => {
      if (snap.exists()) {
        const data = snap.data();
        const updatedData = { tvDisplayTheme: 'dark', audioLang: 'mm', qrImage: null, ...data };
        setClinicConfig(updatedData);
        setTempConfig(updatedData);
        audioLangRef.current = updatedData.audioLang; 
      }
    });

    const unsubQueue = onSnapshot(pubPath('queue'), snap => {
      setTokens(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => a.timestamp - b.timestamp));
    });

    const unsubSkipped = onSnapshot(pubPath('skipped'), snap => {
      setSkippedTokens(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => a.timestamp - b.timestamp));
    });

    const unsubHistory = onSnapshot(pubPath('history'), snap => {
      setCompletedTokens(snap.docs.map(d => ({ ...d.data(), id: d.id })).sort((a,b) => b.timestamp - a.timestamp));
    });

    const unsubCurrent = onSnapshot(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'), snap => {
      if (snap.exists()) {
        const data = { ...snap.data(), id: snap.id }; 
        setCurrentServing(data);
        if (isAudioEnabled && data.lastCallTime !== lastAnnouncedTime.current) {
          announceToken(data, data.callCount || 1);
          lastAnnouncedTime.current = data.lastCallTime;
        }
      } else {
        setCurrentServing(null);
      }
    });

    return () => { unsubSettings(); unsubQueue(); unsubSkipped(); unsubHistory(); unsubCurrent(); };
  }, [user, isAudioEnabled]);


  // ==========================================
  // SOUND SYSTEM
  // ==========================================
  const announceToken = (token, callCount = 1) => {
    if (!token) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime); 
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 1);

      setTimeout(() => {
        const playlist = [];
        const lang = audioLangRef.current; 

        playlist.push('/voice/token_number.mp3');

        const digits = token.tokenNo.split('');
        digits.forEach(digit => {
          if (/[0-9]/.test(digit)) {
            if (lang === 'en') {
              playlist.push(`/voice/en/e${digit}.mp3`);
            } else {
              playlist.push(`/voice/${digit}.mp3`);
            }
          }
        });

        if (token.roomNo && token.roomNo.trim() !== '') {
          playlist.push('/voice/Room.mp3');
          
          let roomStr = token.roomNo;
          roomStr = roomStr.replace(/၁/g, '1').replace(/၂/g, '2').replace(/၃/g, '3')
                           .replace(/၄/g, '4').replace(/၅/g, '5').replace(/၆/g, '6')
                           .replace(/၇/g, '7').replace(/၈/g, '8').replace(/၉/g, '9').replace(/၀/g, '0');
          const roomDigitMatch = roomStr.match(/\d+/); 
          
          if (roomDigitMatch) {
             const rDigits = roomDigitMatch[0].split('');
             rDigits.forEach(d => {
                if (lang === 'en') {
                  playlist.push(`/voice/en/e${d}.mp3`);
                } else {
                  playlist.push(`/voice/${d}.mp3`);
                }
             });
          }
          playlist.push('/voice/goto.mp3');
        } else {
          playlist.push('/voice/last_voice.mp3');
        }

        let currentIdx = 0;
        const playNext = () => {
          if (currentIdx < playlist.length) {
            const audio = new Audio(playlist[currentIdx]);
            audio.onended = () => { currentIdx++; playNext(); };
            audio.onerror = (e) => { console.warn("Audio file missing:", playlist[currentIdx]); currentIdx++; playNext(); };
            audio.play().catch(e => console.error("Play prevented:", e));
          }
        };
        playNext();
      }, 800); 
    } catch(err) {
      console.error("Audio error:", err);
    }
  };

  const handleToggleAudioLanguage = async () => {
    const newLang = clinicConfig.audioLang === 'en' ? 'mm' : 'en';
    try {
      await updateDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'clinic'), { audioLang: newLang });
    } catch (err) {
      console.error("Error toggling language:", err);
      await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'clinic'), { ...clinicConfig, audioLang: newLang });
    }
  };

  // ==========================================
  // FIREBASE ACTIONS
  // ==========================================
  const handleGenerateToken = async (e) => {
    e.preventDefault();
    if (!patientName.trim()) return alert("လူနာအမည် ထည့်ပါ။");

    try {
      if (editingTokenId) {
        const collName = editingListType === 'waiting' ? 'queue' : 'skipped';
        await updateDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', collName, editingTokenId), {
          patientName: patientName || '', diseaseGroup: diseaseGroup || '', doctorName: doctorName || '', roomNo: roomNo || ''
        });
        setEditingTokenId(null); setEditingListType('waiting');
      } else {
        const nextNo = tokens.length + completedTokens.length + skippedTokens.length + (currentServing ? 1 : 0) + 1;
        const newToken = {
          tokenNo: nextNo.toString().padStart(3, '0'),
          patientName: patientName || '', diseaseGroup: diseaseGroup || '', doctorName: doctorName || '', roomNo: roomNo || '',
          date: new Date().toISOString().split('T')[0],
          issueTime: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', hour12: true }),
          status: 'waiting', completedTime: null, timestamp: Date.now()
        };
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'queue'), newToken);
      }
      setPatientName(''); setDiseaseGroup(''); setDoctorName(''); setRoomNo('');
    } catch (err) { console.error("Error saving token:", err); }
  };

  const handleEditToken = (token, listType = 'waiting') => {
    setPatientName(token.patientName || ''); setDiseaseGroup(token.diseaseGroup || ''); setDoctorName(token.doctorName || ''); setRoomNo(token.roomNo || '');
    setEditingTokenId(token.id); setEditingListType(listType);
  };

  const handleDeleteToken = async (id, listType = 'waiting') => {
    if (window.confirm("ဤလူနာစာရင်းကို ပယ်ဖျက်မည်မှာ သေချာပါသလား?")) {
      try {
        const collName = listType === 'waiting' ? 'queue' : 'skipped';
        await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', collName, id));
        if (editingTokenId === id) { setEditingTokenId(null); setPatientName(''); setDiseaseGroup(''); setDoctorName(''); setRoomNo(''); }
      } catch (err) { console.error("Delete Error:", err); }
    }
  };

  const callNextPatient = async () => {
    if (tokens.length === 0 && skippedTokens.length === 0) {
      alert("စောင့်ဆိုင်းနေသော လူနာ မရှိတော့ပါ။");
      if (currentServing) {
        const { id, ...historyData } = currentServing;
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'history'), {
          ...historyData, status: 'completed', completedTime: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', hour12: true }), timestamp: Date.now()
        });
        await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'));
      }
      return;
    }

    if (currentServing) {
      const { id, ...historyData } = currentServing;
      await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'history'), {
        ...historyData, status: 'completed', completedTime: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', hour12: true }), timestamp: Date.now()
      });
    }

    let nextPatient = null;
    let fromColl = '';

    if (normalServedCount >= 2 && skippedTokens.length > 0) {
      nextPatient = skippedTokens[0]; fromColl = 'skipped'; setNormalServedCount(0);
    } else if (tokens.length > 0) {
      nextPatient = tokens[0]; fromColl = 'queue'; setNormalServedCount(prev => prev + 1);
    } else if (skippedTokens.length > 0) {
      nextPatient = skippedTokens[0]; fromColl = 'skipped'; setNormalServedCount(0);
    }

    if (nextPatient) {
      nextPatient.callCount = 1; nextPatient.lastCallTime = Date.now();
      await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'), nextPatient);
      await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', fromColl, nextPatient.id));
    }
  };

  const callPatientDirectly = async (tokenToCall, listType = 'waiting') => {
    if (window.confirm(`တိုကင် ${tokenToCall.tokenNo} (${tokenToCall.patientName}) အား တန်းခေါ်မည်မှာ သေချာပါသလား?`)) {
      if (currentServing) {
        const { id, ...historyData } = currentServing;
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'history'), {
          ...historyData, status: 'completed', completedTime: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Yangon', hour: '2-digit', minute: '2-digit', hour12: true }), timestamp: Date.now()
        });
      }
      tokenToCall.callCount = 1; tokenToCall.lastCallTime = Date.now();
      await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'), tokenToCall);
      const collName = listType === 'waiting' ? 'queue' : 'skipped';
      await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', collName, tokenToCall.id));
    }
  };

  const callCurrentAgain = async () => {
    if (currentServing) {
      await updateDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'), {
        callCount: (currentServing.callCount || 1) + 1, lastCallTime: Date.now()
      });
    }
  };

  const skipCurrentPatient = async () => {
    if (currentServing) {
      if (window.confirm(`တိုကင် ${currentServing.tokenNo} ကို ကျော်မည်မှာ သေချာပါသလား?`)) {
        const { id, ...skippedData } = currentServing;
        await addDoc(collection(db, 'artifacts', APP_ID, 'public', 'data', 'skipped'), { ...skippedData, status: 'skipped', timestamp: Date.now() });
        await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'status', 'current'));
      }
    }
  };

  const handleDeleteHistory = async (id) => {
    if (window.confirm("ဤမှတ်တမ်းကို ဖျက်မည်မှာ သေချာပါသလား?")) {
      await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'history', id));
    }
  };

  const handleClearAllHistory = async () => {
    if (window.confirm("မှတ်တမ်းအားလုံးကို ဖျက်ပစ်မည်မှာ သေချာပါသလား?")) {
      for (const token of completedTokens) {
        await deleteDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'history', token.id));
      }
    }
  };

  // ==========================================
  // PRINT & SETTINGS
  // ==========================================
  const printToken = (token) => {
    const paperWidth = clinicConfig.printPaperSize === '58mm' ? '48mm' : '72mm';
    const printContent = `
      <!DOCTYPE html><html><head><meta charset="utf-8"><title>Print Token</title>
        <style>
          @page { margin: 0; size: auto; }
          body { font-family: 'Arial', sans-serif; margin: 0; padding: 10px 5px; text-align: center; width: ${paperWidth}; color: #000; }
          .header { margin-bottom: 10px; border-bottom: 1px dashed #000; padding-bottom: 5px; }
          .clinic-name { font-size: 16px; font-weight: bold; margin: 0 0 3px 0; }
          .clinic-phone { font-size: 12px; margin: 0; }
          .token-section { margin: 15px 0; }
          .token-label { font-size: 14px; margin: 0; }
          .token-number { font-size: 36px; font-weight: bold; margin: 5px 0; line-height: 1; }
          .details { text-align: left; font-size: 12px; margin-bottom: 15px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
          .detail-row { margin: 4px 0; display: flex; justify-content: space-between; }
          .detail-label { font-weight: bold; }
          .qr-section { margin-top: 15px; text-align: center; }
          .qr-image { width: 100px; height: 100px; object-fit: contain; display: block; margin: 0 auto; }
          .qr-text { font-size: 10px; margin-top: 5px; font-weight: bold; }
          .footer { font-size: 10px; margin-top: 10px; }
          .time { font-size: 11px; margin-top: 5px; }
        </style></head>
      <body>
        <div class="header"><p class="clinic-name">${clinicConfig.name}</p>${clinicConfig.phone ? `<p class="clinic-phone">📞 ${clinicConfig.phone}</p>` : ''}</div>
        <div class="token-section"><p class="token-label">တိုကင်နံပါတ်</p><p class="token-number">${token.tokenNo}</p></div>
        <div class="details">
          <div class="detail-row"><span class="detail-label">အမည်:</span><span>${token.patientName}</span></div>
          ${token.doctorName ? `<div class="detail-row"><span class="detail-label">ဆရာဝန်:</span><span>${token.doctorName}</span></div>` : ''}
          ${token.roomNo ? `<div class="detail-row"><span class="detail-label">အခန်း:</span><span>${token.roomNo}</span></div>` : ''}
          ${token.diseaseGroup ? `<div class="detail-row"><span class="detail-label">ရောဂါ:</span><span>${token.diseaseGroup}</span></div>` : ''}
        </div>
        
        ${clinicConfig.qrImage ? `
        <div class="qr-section">
          <img src="${clinicConfig.qrImage}" class="qr-image" alt="QR Code" />
          <p class="qr-text">စောင့်ဆိုင်းစာရင်းကြည့်ရန် ဖတ်ပါ</p>
        </div>` : ''}

        <div class="footer"><p style="margin:0;">ကျေးဇူးပြု၍ မိမိအလှည့်ကို စောင့်ဆိုင်းပေးပါ။</p><p class="time">${token.issueTime}</p></div>
      </body></html>
    `;
    const printWindow = window.open('', '', 'width=300,height=600');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
  };

  const handleImageUpload = (e, type) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if(type === 'logo') setTempConfig({ ...tempConfig, logoImage: reader.result, logoType: 'image' });
        if(type === 'qr') setTempConfig({ ...tempConfig, qrImage: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddOption = (type, value, setVal) => {
    if (value.trim() !== '') { setTempConfig({ ...tempConfig, [type]: [...tempConfig[type], value.trim()] }); setVal(''); }
  };
  const handleRemoveOption = (type, index) => {
    setTempConfig({ ...tempConfig, [type]: tempConfig[type].filter((_, i) => i !== index) });
  };
  const saveSettings = async () => {
    await setDoc(doc(db, 'artifacts', APP_ID, 'public', 'data', 'settings', 'clinic'), tempConfig);
    setClinicConfig(tempConfig); setIsSettingsOpen(false);
  };
  const cancelSettings = () => {
    setTempConfig(clinicConfig); setIsSettingsOpen(false); setNewDisease(''); setNewDoctor(''); setNewRoom(''); setSettingsActiveTab('general');
  };

  // ==========================================
  // LOGIN COMPONENT
  // ==========================================
  const LoginScreen = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(true);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e) => {
      e.preventDefault();
      setLoading(true); setError('');
      try {
        if (auth.currentUser && auth.currentUser.isAnonymous) {
          await signOut(auth); 
        }
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        await signInWithEmailAndPassword(auth, email, password);
      } catch (err) {
        setError('အီးမေးလ် သို့မဟုတ် စကားဝှက် မှားယွင်းနေပါသည်။');
        setLoading(false);
      }
    };

    return (
      <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center p-4 font-sans relative">
        <button onClick={() => setViewMode('tv')} className="absolute top-6 left-6 text-slate-500 font-bold hover:text-blue-600 transition flex items-center justify-center gap-2 px-4 py-2 rounded-full hover:bg-white shadow-sm border border-slate-200 bg-white/50 backdrop-blur">
          <Monitor size={18} /> TV Display View သို့ ပြန်သွားမည်
        </button>

        <div className="bg-white rounded-3xl shadow-xl w-full max-w-md p-8 animate-in fade-in zoom-in-95 duration-300">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-600/30">
              <Stethoscope size={32} className="text-white" />
            </div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">iDoctor Admin</h1>
            <p className="text-slate-500 mt-2 font-medium">စနစ်အတွင်းသို့ ဝင်ရောက်ရန်</p>
          </div>
          
          {error && <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 text-sm font-bold flex items-center gap-2 border border-red-100"><AlertCircle size={18}/> {error}</div>}

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wider">Email Address</label>
              <input type="email" value={email} onChange={e=>setEmail(e.target.value)} required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition font-medium" placeholder="admin@idoctor.com" />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2 uppercase tracking-wider">Password</label>
              <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition font-medium" placeholder="••••••••" />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <input type="checkbox" id="remember" checked={remember} onChange={e=>setRemember(e.target.checked)} className="w-5 h-5 accent-blue-600 cursor-pointer" />
              <label htmlFor="remember" className="text-sm font-bold text-slate-600 cursor-pointer">မှတ်သားထားပါ (Remember me)</label>
            </div>
            <button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black text-lg py-4 rounded-xl shadow-lg transition transform active:scale-95 disabled:opacity-70 mt-4">
              {loading ? 'ဝင်ရောက်နေသည်...' : 'Login ဝင်မည်'}
            </button>
          </form>
        </div>
      </div>
    );
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
        <div className="w-20 h-20 bg-blue-600 rounded-3xl flex items-center justify-center mb-6 animate-bounce shadow-xl shadow-blue-600/30">
           <Stethoscope size={40} className="text-white" />
        </div>
        <div className="flex items-center gap-3 text-slate-500 font-bold text-lg">
          <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          စနစ်ချိတ်ဆက်နေပါသည်...
        </div>
      </div>
    );
  }

  const isAdminLogged = user && !user.isAnonymous;
  if (viewMode === 'admin' && !isAdminLogged) {
    return <LoginScreen />;
  }

  const filteredHistory = completedTokens.filter(t => {
    const matchesDate = t.date === historyDate;
    const matchesSearch = t.patientName?.toLowerCase().includes(historySearch.toLowerCase()) || t.tokenNo?.includes(historySearch);
    return matchesDate && matchesSearch;
  });

  // ==========================================
  // RENDER UI 
  // ==========================================
  return (
    <div className="font-sans antialiased text-slate-900">
      {/* ---------------- ADMIN NAV ---------------- */}
      {viewMode === 'admin' && (
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex justify-between items-center sticky top-0 z-40 shadow-sm overflow-x-auto">
          <div className="w-10 hidden md:block"></div>
          <div className="flex gap-2 md:gap-4 justify-center flex-grow md:flex-grow-0">
            <button onClick={() => setAdminTab('dashboard')} className={`whitespace-nowrap px-4 md:px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition ${adminTab === 'dashboard' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}><LayoutDashboard size={20} /> Dashboard</button>
            <button onClick={() => setAdminTab('history')} className={`whitespace-nowrap px-4 md:px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition ${adminTab === 'history' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}><History size={20} /> History</button>
            <div className="w-px bg-slate-300 mx-2"></div>
            <button onClick={() => setViewMode('tv')} className={`whitespace-nowrap px-4 md:px-6 py-2 rounded-lg font-bold flex items-center gap-2 transition bg-slate-900 text-white hover:bg-slate-800`}><Monitor size={20} /> TV Display</button>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setTempConfig(clinicConfig); setIsSettingsOpen(true); }} className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-slate-100 transition" title="ဆေးခန်း အချက်အလက် ပြင်ဆင်ရန်"><Settings size={24} /></button>
            <div className="w-px h-6 bg-slate-200 mx-1"></div>
            <button onClick={() => auth.signOut()} className="p-2 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition" title="ထွက်မည် (Logout)"><LogOut size={24} /></button>
          </div>
        </div>
      )}

      {/* ---------------- SETTINGS MODAL ---------------- */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex justify-center items-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 md:p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50 flex-shrink-0">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Settings className="text-blue-600" /> စနစ် ဆက်တင်များ</h2>
              <button onClick={cancelSettings} className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-200 transition"><X size={24} /></button>
            </div>
            <div className="flex flex-col md:flex-row flex-grow overflow-hidden">
              <div className="md:w-1/4 bg-slate-50 border-r border-slate-200 flex flex-row md:flex-col p-4 gap-2 overflow-x-auto flex-shrink-0">
                <button onClick={() => setSettingsActiveTab('general')} className={`flex items-center gap-3 px-4 py-3 rounded-lg font-bold text-left transition whitespace-nowrap md:whitespace-normal ${settingsActiveTab === 'general' ? 'bg-blue-100 text-blue-700' : 'text-slate-600 hover:bg-slate-200'}`}><Stethoscope size={18} /> ဆေးခန်း အချက်အလက်</button>
                <button onClick={() => setSettingsActiveTab('options')} className={`flex items-center gap-3 px-4 py-3 rounded-lg font-bold text-left transition whitespace-nowrap md:whitespace-normal ${settingsActiveTab === 'options' ? 'bg-blue-100 text-blue-700' : 'text-slate-600 hover:bg-slate-200'}`}><List size={18} /> စာရင်းများ (Dropdowns)</button>
                <button onClick={() => setSettingsActiveTab('print')} className={`flex items-center gap-3 px-4 py-3 rounded-lg font-bold text-left transition whitespace-nowrap md:whitespace-normal ${settingsActiveTab === 'print' ? 'bg-blue-100 text-blue-700' : 'text-slate-600 hover:bg-slate-200'}`}><Printer size={18} /> တိုကင် ဘောက်ချာ</button>
              </div>

              <div className="md:w-3/4 p-4 md:p-6 overflow-y-auto">
                {settingsActiveTab === 'general' && (
                  <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                    <h3 className="font-bold text-lg text-slate-800 border-b pb-2">အထွေထွေ အချက်အလက်များ</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">ဆေးခန်းအမည် (Clinic Name)</label>
                        <input type="text" value={tempConfig.name} onChange={(e) => setTempConfig({...tempConfig, name: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">ဖုန်းနံပါတ် (Phone)</label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                          <input type="text" value={tempConfig.phone} onChange={(e) => setTempConfig({...tempConfig, phone: e.target.value})} className="w-full pl-9 p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" placeholder="ဥပမာ - 09-123456789" />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">ခေါင်းစဉ်အောက်စာသား (Subtitle)</label>
                      <input type="text" value={tempConfig.subtitle} onChange={(e) => setTempConfig({...tempConfig, subtitle: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">TV အောက်ခြေ ကြေညာချက် (Ticker Text)</label>
                      <textarea value={tempConfig.tickerText} onChange={(e) => setTempConfig({...tempConfig, tickerText: e.target.value})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 resize-y" rows="2"></textarea>
                    </div>
                    
                    {/* TV Display Theme Selection */}
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-3">TV မျက်နှာပြင် အရောင် (Display Theme)</label>
                      <div className="flex gap-4">
                        <label className={`flex-1 flex flex-col items-center justify-center p-3 border-2 rounded-xl cursor-pointer transition ${tempConfig.tvDisplayTheme === 'dark' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="tvDisplayTheme" className="hidden" checked={tempConfig.tvDisplayTheme === 'dark'} onChange={() => setTempConfig({...tempConfig, tvDisplayTheme: 'dark'})} />
                          <Moon size={24} className={tempConfig.tvDisplayTheme === 'dark' ? 'text-blue-600 mb-1' : 'text-slate-400 mb-1'} />
                          <span className="font-medium text-sm text-slate-700">Dark Mode</span>
                        </label>
                        <label className={`flex-1 flex flex-col items-center justify-center p-3 border-2 rounded-xl cursor-pointer transition ${tempConfig.tvDisplayTheme === 'light' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="tvDisplayTheme" className="hidden" checked={tempConfig.tvDisplayTheme === 'light'} onChange={() => setTempConfig({...tempConfig, tvDisplayTheme: 'light'})} />
                          <Sun size={24} className={tempConfig.tvDisplayTheme === 'light' ? 'text-blue-600 mb-1' : 'text-slate-400 mb-1'} />
                          <span className="font-medium text-sm text-slate-700">Light Mode</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-3">Logo အမျိုးအစား ရွေးချယ်ရန်</label>
                      <div className="flex gap-4">
                        <label className={`flex-1 flex flex-col items-center justify-center p-3 border-2 rounded-xl cursor-pointer transition ${tempConfig.logoType === 'icon' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="logoType" className="hidden" checked={tempConfig.logoType === 'icon'} onChange={() => setTempConfig({...tempConfig, logoType: 'icon'})} />
                          <Stethoscope size={24} className={tempConfig.logoType === 'icon' ? 'text-blue-600 mb-1' : 'text-slate-400 mb-1'} />
                          <span className="font-medium text-sm text-slate-700">မူလ Icon</span>
                        </label>
                        <label className={`flex-1 flex flex-col items-center justify-center p-3 border-2 rounded-xl cursor-pointer transition ${tempConfig.logoType === 'image' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="logoType" className="hidden" checked={tempConfig.logoType === 'image'} onChange={() => setTempConfig({...tempConfig, logoType: 'image'})} />
                          <ImageIcon size={24} className={tempConfig.logoType === 'image' ? 'text-blue-600 mb-1' : 'text-slate-400 mb-1'} />
                          <span className="font-medium text-sm text-slate-700">PNG / ပုံထည့်မည်</span>
                        </label>
                      </div>
                    </div>
                    {tempConfig.logoType === 'image' && (
                      <div className="animate-in fade-in">
                        <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'logo')} className="hidden" id="logo-upload" />
                        <label htmlFor="logo-upload" className="flex items-center justify-center gap-2 w-full p-3 border border-dashed border-blue-400 bg-blue-50 text-blue-700 rounded-lg cursor-pointer hover:bg-blue-100 transition">
                          <Upload size={18} /> {tempConfig.logoImage ? 'ပုံအသစ်ပြန်ရွေးမည်' : 'ကွန်ပျူတာထဲမှ ပုံရွေးမည်'}
                        </label>
                        {tempConfig.logoImage && (
                           <div className="mt-3 bg-slate-100 p-2 rounded-lg border border-slate-200 flex justify-center"><img src={tempConfig.logoImage} alt="Preview" className="h-16 w-auto object-contain" /></div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {settingsActiveTab === 'options' && (
                  <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                    <h3 className="font-bold text-lg text-slate-800 border-b pb-2">စာရင်းများ (Dropdowns) ပြင်ဆင်ရန်</h3>
                    <div className="space-y-4">
                      <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
                        <label className="block text-sm font-bold text-slate-700 mb-2">ဆရာဝန် အမည်များ</label>
                        <div className="flex gap-2 mb-3">
                          <input type="text" value={newDoctor} onChange={(e) => setNewDoctor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddOption('doctorOptions', newDoctor, setNewDoctor)} className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="ဒေါက်တာ အမည်အသစ်..." />
                          <button type="button" onClick={() => handleAddOption('doctorOptions', newDoctor, setNewDoctor)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg flex items-center gap-1 transition"><Plus size={18} /> Add</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {tempConfig.doctorOptions.map((item, idx) => (
                            <span key={idx} className="bg-slate-100 border border-slate-300 text-slate-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-2">{item} <XCircle size={16} onClick={() => handleRemoveOption('doctorOptions', idx)} className="text-red-400 hover:text-red-600 cursor-pointer" /></span>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
                        <label className="block text-sm font-bold text-slate-700 mb-2">အခန်း နံပါတ်များ</label>
                        <div className="flex gap-2 mb-3">
                          <input type="text" value={newRoom} onChange={(e) => setNewRoom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddOption('roomOptions', newRoom, setNewRoom)} className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="အခန်း အသစ်..." />
                          <button type="button" onClick={() => handleAddOption('roomOptions', newRoom, setNewRoom)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg flex items-center gap-1 transition"><Plus size={18} /> Add</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {tempConfig.roomOptions.map((item, idx) => (
                            <span key={idx} className="bg-slate-100 border border-slate-300 text-slate-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-2">{item} <XCircle size={16} onClick={() => handleRemoveOption('roomOptions', idx)} className="text-red-400 hover:text-red-600 cursor-pointer" /></span>
                          ))}
                        </div>
                      </div>
                      <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
                        <label className="block text-sm font-bold text-slate-700 mb-2">ရောဂါ အုပ်စုများ</label>
                        <div className="flex gap-2 mb-3">
                          <input type="text" value={newDisease} onChange={(e) => setNewDisease(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleAddOption('diseaseOptions', newDisease, setNewDisease)} className="flex-1 p-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm" placeholder="ရောဂါ အသစ်..." />
                          <button type="button" onClick={() => handleAddOption('diseaseOptions', newDisease, setNewDisease)} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg flex items-center gap-1 transition"><Plus size={18} /> Add</button>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {tempConfig.diseaseOptions.map((item, idx) => (
                            <span key={idx} className="bg-slate-100 border border-slate-300 text-slate-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-2">{item} <XCircle size={16} onClick={() => handleRemoveOption('diseaseOptions', idx)} className="text-red-400 hover:text-red-600 cursor-pointer" /></span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {settingsActiveTab === 'print' && (
                  <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
                    <h3 className="font-bold text-lg text-slate-800 border-b pb-2">တိုကင် ဘောက်ချာ ပြင်ဆင်ရန်</h3>
                    
                    {/* QR Code Upload Section */}
                    <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 mb-6">
                      <label className="block text-sm font-bold text-slate-700 mb-3 flex items-center gap-2"><QrCode size={18}/> ဘောက်ချာတွင်ပါမည့် QR ပုံ (ရွေးချယ်ရန်)</label>
                      <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, 'qr')} className="hidden" id="qr-upload" />
                      <label htmlFor="qr-upload" className="flex items-center justify-center gap-2 w-full p-4 border-2 border-dashed border-emerald-400 bg-emerald-50 text-emerald-700 rounded-xl cursor-pointer hover:bg-emerald-100 transition font-bold">
                        <Upload size={20} /> {tempConfig.qrImage ? 'QR ပုံ အသစ်ပြန်ရွေးမည်' : 'ကွန်ပျူတာထဲမှ QR ပုံရွေးမည်'}
                      </label>
                      {tempConfig.qrImage && (
                          <div className="mt-4 bg-white p-3 rounded-xl border border-slate-200 flex justify-center shadow-sm">
                            <img src={tempConfig.qrImage} alt="QR Code Preview" className="w-32 h-32 object-contain" />
                          </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-3">Mini Printer စက္ကူအရွယ်အစား (Paper Size)</label>
                      <div className="flex gap-4">
                        <label className={`flex-1 flex flex-col items-center justify-center p-4 border-2 rounded-xl cursor-pointer transition ${tempConfig.printPaperSize === '58mm' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="paperSize" className="hidden" checked={tempConfig.printPaperSize === '58mm'} onChange={() => setTempConfig({...tempConfig, printPaperSize: '58mm'})} />
                          <FileText size={32} className={tempConfig.printPaperSize === '58mm' ? 'text-blue-600 mb-2' : 'text-slate-400 mb-2'} />
                          <span className="font-bold text-slate-800">58mm</span>
                          <span className="text-xs text-slate-500 text-center mt-1">အသုံးများသော Mini Printer (Bluetooth/USB)</span>
                        </label>
                        <label className={`flex-1 flex flex-col items-center justify-center p-4 border-2 rounded-xl cursor-pointer transition ${tempConfig.printPaperSize === '80mm' ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="paperSize" className="hidden" checked={tempConfig.printPaperSize === '80mm'} onChange={() => setTempConfig({...tempConfig, printPaperSize: '80mm'})} />
                          <FileText size={40} className={tempConfig.printPaperSize === '80mm' ? 'text-blue-600 mb-2' : 'text-slate-400 mb-2'} />
                          <span className="font-bold text-slate-800">80mm</span>
                          <span className="text-xs text-slate-500 text-center mt-1">ဆိုင်သုံး POS Printer အကြီးများ</span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="p-4 md:p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3 flex-shrink-0">
              <button onClick={cancelSettings} className="px-5 py-2.5 rounded-lg font-bold text-slate-600 bg-slate-200 hover:bg-slate-300 transition">ပယ်ဖျက်မည်</button>
              <button onClick={saveSettings} className="px-5 py-2.5 rounded-lg font-bold text-white bg-blue-600 hover:bg-blue-700 transition shadow-md">သိမ်းဆည်းမည်</button>
            </div>
          </div>
        </div>
      )}

      <datalist id="disease-options">{clinicConfig.diseaseOptions.map((opt, idx) => <option key={idx} value={opt} />)}</datalist>
      <datalist id="doctor-options">{clinicConfig.doctorOptions.map((opt, idx) => <option key={idx} value={opt} />)}</datalist>
      <datalist id="room-options">{clinicConfig.roomOptions.map((opt, idx) => <option key={idx} value={opt} />)}</datalist>

      {/* ---------------- ADMIN DASHBOARD OR HISTORY ---------------- */}
      {viewMode === 'admin' ? (
        adminTab === 'dashboard' ? (
          <div className="flex flex-col md:flex-row gap-6 p-4 md:p-6 bg-slate-50 min-h-[calc(100vh-70px)]">
            {/* Left Column: Token Generation */}
            <div className="md:w-1/3 bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
              <div className="flex items-center gap-2 mb-6">
                {editingTokenId ? <Edit className="text-orange-600" /> : <UserPlus className="text-blue-600" />}
                <h2 className="text-xl font-bold text-slate-800">
                  {editingTokenId ? 'စာရင်းပြင်ဆင်ရန်' : 'တိုကင်အသစ် ထုတ်ရန်'}
                </h2>
              </div>
              <form onSubmit={handleGenerateToken} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">လူနာအမည် <span className="text-red-500">*</span></label>
                  <input type="text" value={patientName} onChange={(e) => setPatientName(e.target.value)} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" placeholder="ဥပမာ - ဦးဘ" autoComplete="off" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ရောဂါအုပ်စု</label>
                  <input type="text" list="disease-options" value={diseaseGroup} onChange={(e) => setDiseaseGroup(e.target.value)} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" placeholder="မထည့်လည်းရပါသည် (Optional)" autoComplete="off" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">ပြသမည့် ဆရာဝန်</label>
                  <input type="text" list="doctor-options" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" placeholder="မထည့်လည်းရပါသည် (Optional)" autoComplete="off" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">အခန်းနံပါတ်</label>
                  <input type="text" list="room-options" value={roomNo} onChange={(e) => setRoomNo(e.target.value)} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-slate-900" placeholder="မထည့်လည်းရပါသည် (Optional)" autoComplete="off" />
                </div>
                <div className="pt-2 flex gap-2">
                  <button type="submit" className={`flex-1 ${editingTokenId ? 'bg-orange-600 hover:bg-orange-700' : 'bg-blue-600 hover:bg-blue-700'} text-white font-bold py-3 px-4 rounded-lg transition duration-200 flex justify-center items-center gap-2`}>
                    {editingTokenId ? <><CheckCircle2 size={18} /> ပြင်ဆင်မည်</> : <><Printer size={18} /> တိုကင်ထုတ်မည်</>}
                  </button>
                  {editingTokenId && (
                    <button type="button" onClick={() => { setEditingTokenId(null); setEditingListType('waiting'); setPatientName(''); setDiseaseGroup(''); setDoctorName(''); setRoomNo(''); }} className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-3 px-4 rounded-lg transition">Back</button>
                  )}
                </div>
              </form>
            </div>

            {/* Right Column: Queue Management */}
            <div className="md:w-2/3 flex flex-col gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                 <div className="flex justify-between items-center mb-4 border-b pb-2">
                   <h2 className="text-xl font-bold text-slate-800">စီမံခန့်ခွဲမှု (Action Panel)</h2>
                   
                   {/* Language Swap Button */}
                   <button 
                     onClick={handleToggleAudioLanguage}
                     className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-sm font-bold text-blue-700 transition"
                     title="ဂဏန်းများကို မြန်မာလို (သို့) အင်္ဂလိပ်လို ခေါ်ရန် ပြောင်းမည်"
                   >
                     <Languages size={16} />
                     {clinicConfig.audioLang === 'en' ? '🗣️ Voice: English' : '🗣️ အသံ: မြန်မာ'}
                   </button>
                 </div>
                 <div className="flex flex-col gap-4 bg-blue-50 p-6 rounded-lg border border-blue-100">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4 border-b border-blue-200 pb-4">
                      <div className="text-center md:text-left">
                        <p className="text-slate-600 text-sm mb-1">လက်ရှိ ပြသနေသော နံပါတ်</p>
                        {currentServing ? (
                          <div className="flex items-center gap-3 justify-center md:justify-start">
                            <span className="text-5xl font-black text-blue-700">{currentServing.tokenNo}</span>
                            <div className="flex flex-col text-left">
                              <span className="text-lg font-bold text-slate-800">{currentServing.patientName}</span>
                              {currentServing.roomNo && <span className="text-sm font-medium text-slate-600">{currentServing.roomNo}</span>}
                            </div>
                          </div>
                        ) : (
                          <span className="text-2xl font-bold text-slate-400">မရှိသေးပါ</span>
                        )}
                      </div>
                      {currentServing && (
                        <div className="flex gap-2 justify-center">
                           <button onClick={callCurrentAgain} className="bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded-lg shadow transition flex items-center gap-2"><Volume2 size={18} /> ထပ်ခေါ်မည် <span className="bg-yellow-600 px-2 py-0.5 rounded-full text-xs">{currentServing.callCount || 1}</span></button>
                           <button onClick={skipCurrentPatient} className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg shadow transition flex items-center gap-2"><SkipForward size={18} /> ကျော်မည်</button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col md:flex-row justify-between items-center pt-2 gap-4">
                      <div className="text-sm text-slate-500 text-center md:text-left"><span className="font-bold text-blue-800">Auto-Recall Info:</span> {normalServedCount} / 2 ပြီးပါက ကျော်ထားသူအား ပြန်ခေါ်မည်။</div>
                      <button onClick={callNextPatient} className="w-full md:w-auto bg-green-500 hover:bg-green-600 text-white text-lg font-bold py-3 px-8 rounded-xl shadow-md transition duration-200 flex justify-center items-center gap-3 transform hover:scale-105 active:scale-95">နောက်လူနာ ခေါ်မည် <ArrowRight size={24} /></button>
                    </div>
                 </div>
              </div>

              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex-grow overflow-hidden">
                <div className="flex justify-between items-center mb-4 border-b pb-2">
                  <h2 className="text-xl font-bold text-slate-800">စောင့်ဆိုင်းနေသူများ စာရင်း</h2>
                  <span className="bg-orange-100 text-orange-800 py-1 px-3 rounded-full text-sm font-bold">စုစုပေါင်း: {tokens.length} ဦး</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[500px]">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <th className="p-3 font-semibold">နံပါတ်</th>
                        <th className="p-3 font-semibold">အမည်</th>
                        <th className="p-3 font-semibold">ဆရာဝန်/အခန်း</th>
                        <th className="p-3 font-semibold text-right">လုပ်ဆောင်ချက်</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tokens.length === 0 ? (
                        <tr><td colSpan="4" className="text-center p-6 text-slate-400 italic">စောင့်ဆိုင်းနေသူ မရှိပါ</td></tr>
                      ) : (
                        tokens.map((token) => (
                          <tr key={token.id} className="border-b border-slate-100 hover:bg-slate-50 transition group">
                            <td className="p-3"><span className="font-bold text-lg text-slate-800">{token.tokenNo}</span></td>
                            <td className="p-3"><div className="font-medium text-slate-800">{token.patientName}</div>{token.diseaseGroup && <div className="text-xs text-slate-500">{token.diseaseGroup}</div>}</td>
                            <td className="p-3"><div className="text-sm text-slate-700">{token.doctorName || '-'}</div>{token.roomNo && <div className="text-xs text-slate-500">{token.roomNo}</div>}</td>
                            <td className="p-3 text-right">
                               <div className="flex justify-end gap-1">
                                 <button onClick={() => callPatientDirectly(token, 'waiting')} className="text-emerald-600 hover:bg-emerald-100 p-2 rounded-md transition font-bold flex items-center gap-1" title="ဤလူနာအား ယခုချက်ချင်းခေါ်မည်"><BellRing size={16} /> တန်းခေါ်မည်</button>
                                 <div className="w-px bg-slate-200 mx-1"></div>
                                 <button onClick={() => printToken(token)} className="text-blue-600 hover:bg-blue-100 p-2 rounded-md transition" title="Print ပြန်ထုတ်ရန်"><Printer size={18} /></button>
                                 <button onClick={() => handleEditToken(token, 'waiting')} className="text-orange-500 hover:bg-orange-100 p-2 rounded-md transition" title="ပြင်ဆင်ရန်"><Edit size={18} /></button>
                                 <button onClick={() => handleDeleteToken(token.id, 'waiting')} className="text-red-500 hover:bg-red-100 p-2 rounded-md transition" title="ဖျက်ရန်"><Trash2 size={18} /></button>
                               </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {skippedTokens.length > 0 && (
                   <div className="mt-6 border border-red-200 bg-red-50 rounded-lg p-4">
                     <h3 className="text-red-700 font-bold flex items-center gap-2 mb-4 border-b border-red-200 pb-2"><AlertCircle size={18}/> ကျော်သွားသော လူနာများ ({skippedTokens.length} ဦး)</h3>
                     <div className="flex flex-col gap-2">
                       {skippedTokens.map(token => (
                          <div key={token.id} className="flex justify-between items-center bg-white border border-red-100 p-2 rounded-md shadow-sm">
                             <div className="flex items-center gap-3">
                               <span className="font-bold text-lg text-red-700 w-12">{token.tokenNo}</span>
                               <div><div className="font-medium text-slate-800 text-sm">{token.patientName}</div>{token.roomNo && <div className="text-xs text-slate-500">{token.roomNo}</div>}</div>
                             </div>
                             <div className="flex justify-end gap-1">
                                 <button onClick={() => callPatientDirectly(token, 'skipped')} className="text-emerald-600 hover:bg-emerald-100 p-1.5 rounded-md transition font-bold flex items-center gap-1 text-sm" title="ဤလူနာအား ယခုချက်ချင်းခေါ်မည်"><BellRing size={14} /> ခေါ်မည်</button>
                                 <div className="w-px bg-slate-200 mx-1"></div>
                                 <button onClick={() => handleEditToken(token, 'skipped')} className="text-orange-500 hover:bg-orange-100 p-1.5 rounded-md transition" title="ပြင်ဆင်ရန်"><Edit size={16} /></button>
                                 <button onClick={() => handleDeleteToken(token.id, 'skipped')} className="text-red-500 hover:bg-red-100 p-1.5 rounded-md transition" title="ဖျက်ရန်"><Trash2 size={16} /></button>
                             </div>
                          </div>
                       ))}
                     </div>
                   </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 md:p-6 bg-slate-50 min-h-[calc(100vh-70px)]">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 border-b border-slate-100 pb-6">
                <div>
                  <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2"><History className="text-emerald-600" /> လူနာ မှတ်တမ်းများ</h2>
                  <p className="text-slate-500 text-sm mt-1">ပြသပြီးစီးခဲ့သော လူနာများ၏ အသေးစိတ်မှတ်တမ်းများ ပြန်လည်ကြည့်ရှုရန်</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto items-center">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input type="text" placeholder="အမည် (သို့) နံပါတ်ဖြင့် ရှာရန်..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="w-full sm:w-64 pl-10 p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900" />
                  </div>
                  <div className="relative">
                    <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                    <input type="date" value={historyDate} onChange={(e) => setHistoryDate(e.target.value)} className="w-full sm:w-auto pl-10 p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 font-medium" />
                  </div>
                  <div className="w-px h-10 bg-slate-200 hidden sm:block mx-2"></div>
                  <button onClick={handleClearAllHistory} className="bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2.5 rounded-lg font-bold flex items-center gap-2 transition whitespace-nowrap">
                    <Trash2 size={18}/> အားလုံးဖျက်မည်
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <th className="p-4 font-semibold">တိုကင်နံပါတ်</th>
                      <th className="p-4 font-semibold">လူနာအမည်</th>
                      <th className="p-4 font-semibold">ရောဂါအုပ်စု</th>
                      <th className="p-4 font-semibold">ဆရာဝန်/အခန်း</th>
                      <th className="p-4 font-semibold">ပြီးစီးချိန်</th>
                      <th className="p-4 font-semibold text-right">လုပ်ဆောင်ချက်</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.length === 0 ? (
                      <tr><td colSpan="6" className="text-center p-12 text-slate-400"><History size={48} className="mx-auto mb-3 opacity-20" /><p className="text-lg">ဤရက်စွဲတွင် ပြသခဲ့သော လူနာမှတ်တမ်း မရှိသေးပါ။</p></td></tr>
                    ) : (
                      filteredHistory.map((token, idx) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50 transition">
                          <td className="p-4"><span className="font-bold text-lg text-slate-800">{token.tokenNo}</span></td>
                          <td className="p-4 font-medium text-slate-800">{token.patientName}</td>
                          <td className="p-4 text-slate-600">{token.diseaseGroup || '-'}</td>
                          <td className="p-4"><div className="text-sm font-medium text-slate-700">{token.doctorName || '-'}</div><div className="text-xs text-slate-500">{token.roomNo || '-'}</div></td>
                          <td className="p-4"><span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-medium">{token.completedTime || 'N/A'}</span></td>
                          <td className="p-4 text-right">
                             <button onClick={() => handleDeleteHistory(token.id)} className="text-red-500 hover:bg-red-100 p-2 rounded-md transition" title="မှတ်တမ်းဖျက်ရန်">
                               <Trash2 size={18} />
                             </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 text-sm text-slate-500 text-right">မှတ်တမ်း စုစုပေါင်း: {filteredHistory.length} ခု</div>
            </div>
          </div>
        )
      ) : (
        /* ---------------- TV DISPLAY VIEW (Dynamic Light/Dark Mode) ---------------- */
        <div className={`min-h-screen flex flex-col font-sans relative transition-colors duration-500 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-slate-50 text-slate-900' : 'bg-slate-900 text-white'}`}>
          
          {/* AUDIO ENABLE BUTTON (Kept as requested, hidden on desktop, visible on mobile usually) */}
          {!isAudioEnabled && (
            <button
              onClick={() => setIsAudioEnabled(true)}
              className="w-full bg-yellow-500 text-yellow-900 font-bold py-3 text-center animate-pulse hover:bg-yellow-400 transition cursor-pointer z-50 shadow-md text-sm md:text-base flex justify-center items-center gap-2"
            >
              <Volume2 size={20} /> အသံစနစ်ဖွင့်ရန် ဤနေရာကို တစ်ချက်နှိပ်ပါ (Click Here to Enable Sound)
            </button>
          )}

          <header className={`p-4 md:p-6 flex flex-col md:flex-row justify-between items-center shadow-lg border-b gap-4 transition-colors duration-500 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-white border-slate-200' : 'bg-slate-800 border-slate-700'}`}>
            <div className="flex items-center gap-3 cursor-pointer group" onDoubleClick={() => {setViewMode('admin'); setAdminTab('dashboard');}} title="Double click to return Admin Panel">
              {clinicConfig.logoType === 'icon' || !clinicConfig.logoImage ? (
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition flex-shrink-0 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-blue-600' : 'bg-blue-600 group-hover:bg-blue-500'}`}><Stethoscope size={28} className="text-white" /></div>
              ) : (
                <div className="h-12 md:h-14 flex items-center justify-center flex-shrink-0"><img src={clinicConfig.logoImage} alt="Clinic Logo" className="h-full w-auto max-w-[150px] object-contain rounded-lg" /></div>
              )}
              <div>
                <h1 className={`text-2xl md:text-3xl font-black tracking-wider ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-800' : 'text-white'}`}>{clinicConfig.name}</h1>
                <p className={`text-sm mt-1 ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{clinicConfig.subtitle}</p>
              </div>
            </div>
            
            {/* Myanmar Time Clock Display */}
            <div className={`text-lg md:text-xl font-medium flex items-center gap-2 ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-600' : 'text-slate-300'}`}>
              <Clock size={24} />{currentTime}
            </div>
          </header>

          <div className="flex-grow flex flex-col lg:flex-row p-4 md:p-6 gap-6">
            <div className="lg:w-2/3 flex flex-col gap-6">
              <div className={`rounded-3xl p-6 md:p-10 flex-grow flex flex-col justify-center items-center relative overflow-hidden transition-colors duration-500 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-gradient-to-br from-blue-50 to-white border border-blue-200 shadow-xl' : 'bg-gradient-to-br from-blue-900 to-blue-950 border border-blue-800 shadow-2xl'}`}>
                
                {clinicConfig.tvDisplayTheme === 'dark' && <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-blue-600 rounded-full mix-blend-multiply filter blur-3xl opacity-30 animate-pulse"></div>}

                <h2 className={`text-2xl md:text-3xl font-bold mb-6 tracking-widest text-center ${clinicConfig.tvDisplayTheme === 'light' ? 'text-blue-600' : 'text-blue-300'}`}>ယခု ပြသနေသော နံပါတ်</h2>
                <div className={`text-[8rem] md:text-[12rem] leading-none font-black mb-8 ${clinicConfig.tvDisplayTheme === 'light' ? 'text-blue-700 drop-shadow-xl' : 'text-white text-shadow-lg drop-shadow-2xl'}`}>{currentServing ? currentServing.tokenNo : '---'}</div>
                
                {currentServing && (currentServing.roomNo || currentServing.doctorName) && (
                  <div className={`w-full max-w-2xl backdrop-blur-md rounded-2xl p-4 md:p-6 flex flex-col md:flex-row justify-around items-center border gap-4 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-white/90 border-blue-100 shadow-sm' : 'bg-slate-800/80 border-slate-600'}`}>
                    {currentServing.roomNo && (
                      <div className="text-center w-full"><div className={`text-sm mb-1 md:mb-2 flex justify-center ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}><DoorOpen size={20}/></div><div className={`text-2xl md:text-3xl font-bold ${clinicConfig.tvDisplayTheme === 'light' ? 'text-amber-600' : 'text-yellow-400'}`}>{currentServing.roomNo}</div></div>
                    )}
                    {currentServing.roomNo && currentServing.doctorName && (<><div className={`hidden md:block w-px h-16 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-blue-100' : 'bg-slate-600'}`}></div><div className={`block md:hidden h-px w-full ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-blue-100' : 'bg-slate-600'}`}></div></>)}
                    {currentServing.doctorName && (
                      <div className="text-center w-full"><div className={`text-sm mb-1 md:mb-2 flex justify-center ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}><User size={20}/></div><div className={`text-xl md:text-2xl font-bold ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-800' : 'text-white'}`}>{currentServing.doctorName}</div></div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:w-1/3 flex flex-col gap-6">
              <div className={`border rounded-3xl p-4 md:p-6 flex-grow flex flex-col transition-colors duration-500 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-white border-slate-200 shadow-lg' : 'bg-slate-800 border-slate-700 shadow-xl'}`}>
                <h3 className={`text-xl md:text-2xl font-bold mb-6 flex items-center gap-2 border-b pb-4 ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-800 border-slate-100' : 'text-slate-300 border-slate-700'}`}><ArrowRight className="text-green-500" /> နောက်စောင့်ဆိုင်းရမည့်သူများ</h3>
                <div className="flex-grow flex flex-col gap-4">
                  {tokens.slice(0, 4).map((token, idx) => (
                    <div key={token.id} className={`rounded-xl p-3 md:p-4 flex items-center justify-between border ${idx === 0 ? (clinicConfig.tvDisplayTheme === 'light' ? 'bg-blue-50 border-blue-200' : 'bg-slate-700/80 border-slate-500') : (clinicConfig.tvDisplayTheme === 'light' ? 'bg-slate-50 border-slate-100' : 'bg-slate-700/50 border-slate-600')}`}>
                      <div className="flex items-center gap-3 md:gap-4">
                        <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex justify-center items-center font-bold text-lg md:text-xl flex-shrink-0 ${idx === 0 ? 'bg-green-500 text-white' : (clinicConfig.tvDisplayTheme === 'light' ? 'bg-slate-200 text-slate-600' : 'bg-slate-600 text-slate-300')}`}>{idx + 1}</div>
                        <div><div className={`text-2xl md:text-3xl font-black ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-800' : 'text-white'}`}>{token.tokenNo}</div></div>
                      </div>
                      {(token.roomNo || token.doctorName) && (
                        <div className="text-right">
                          {token.roomNo && <div className={`font-bold text-sm md:text-base ${clinicConfig.tvDisplayTheme === 'light' ? 'text-amber-600' : 'text-yellow-400'}`}>{token.roomNo}</div>}
                          {token.doctorName && <div className={`text-xs md:text-sm ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{token.doctorName}</div>}
                        </div>
                      )}
                    </div>
                  ))}
                  {tokens.length === 0 && (
                    <div className="flex-grow flex justify-center items-center flex-col gap-3 py-6"><CheckCircle2 size={40} className={`opacity-50 ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-400' : 'text-slate-500'}`} /><p className={`text-base md:text-lg ${clinicConfig.tvDisplayTheme === 'light' ? 'text-slate-400' : 'text-slate-500'}`}>စောင့်ဆိုင်းသူ မရှိတော့ပါ</p></div>
                  )}
                </div>
              </div>

              {skippedTokens.length > 0 && (
                <div className={`border-2 rounded-3xl p-5 md:p-6 transition-colors duration-500 ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-red-50 border-red-100 shadow-lg' : 'bg-gradient-to-br from-red-950/80 to-red-900/60 border-red-800/80 shadow-2xl'}`}>
                  <h3 className={`text-xl md:text-2xl font-black mb-5 flex items-center gap-3 border-b pb-4 shadow-sm ${clinicConfig.tvDisplayTheme === 'light' ? 'text-red-700 border-red-200' : 'text-red-300 border-red-800/50'}`}><AlertCircle size={28} className={clinicConfig.tvDisplayTheme === 'light' ? 'text-red-600' : 'text-red-400'} /> ကျော်သွားသော လူနာများ</h3>
                  {skippedTokens.length <= 3 ? (
                    <div className="flex flex-col gap-4">
                      {skippedTokens.map((token) => (
                         <div key={token.id} className={`flex justify-between items-center p-4 rounded-2xl border shadow-inner ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-white border-red-200' : 'bg-red-950/50 border-red-700/50'}`}>
                           <span className={`text-4xl md:text-5xl font-black tracking-wider drop-shadow-md ${clinicConfig.tvDisplayTheme === 'light' ? 'text-red-700' : 'text-white'}`}>{token.tokenNo}</span><span className={`font-bold text-sm md:text-base px-3 py-1.5 rounded-lg border ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-red-100 text-red-600 border-red-200' : 'bg-red-900/50 text-red-200 border-red-800/50'}`}>ပြန်လည်ခေါ်ယူပါမည်</span>
                         </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {skippedTokens.map((token) => (
                         <div key={token.id} className={`px-4 py-3 rounded-2xl border shadow-inner flex-grow flex justify-center items-center ${clinicConfig.tvDisplayTheme === 'light' ? 'bg-white border-red-200' : 'bg-red-950/50 border-red-700/50'}`}><span className={`text-3xl md:text-4xl font-black drop-shadow-md ${clinicConfig.tvDisplayTheme === 'light' ? 'text-red-700' : 'text-white'}`}>{token.tokenNo}</span></div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
          
          {/* Footer Ticker */}
          <div className="bg-blue-600 text-white py-2 px-6 text-sm md:text-base font-medium overflow-hidden whitespace-nowrap">
            <div className="animate-[marquee_20s_linear_infinite] inline-block">
              {clinicConfig.tickerText}
            </div>
          </div>

        </div>
      )}

      {/* Custom Styles for Animations */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes marquee {
          0% { transform: translateX(100%); }
          100% { transform: translateX(-100%); }
        }
      `}} />
    </div>
  );
}