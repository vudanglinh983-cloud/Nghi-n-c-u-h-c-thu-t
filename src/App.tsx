import React, { useState, useEffect } from 'react';
import { 
  BookOpen, Users, FileText, PenTool, Award, Printer, 
  Sparkles, CheckCircle2, AlertCircle, ChevronRight, Download, 
  RefreshCw, Plus, Trash2, Edit3, Layers, BookMarked, ShieldCheck, 
  FileCheck, Play, ArrowRight, HelpCircle, Zap, Eye, EyeOff
} from 'lucide-react';

interface ReferenceItem {
  apa: string;
  summary: string;
}

interface Expert {
  expertName: string;
  role: string;
  avatar: string;
  feedback: string;
  questions: string[];
  suggestions: string[];
  integrated?: boolean;
}

interface Section {
  id: string;
  title: string;
  wordTarget: number;
  description: string;
  content?: string;
  localNotes?: string;
}

interface Chapter {
  chapterNumber: number;
  chapterTitle: string;
  sections: Section[];
}

interface OutlineData {
  totalWordTarget: number;
  chapters: Chapter[];
}

interface EvaluationScores {
  logic: number;
  dataReliability: number;
  noveltyAndPolicy: number;
  overall: number;
}

interface Critique {
  chapter: string;
  strengths: string;
  weaknesses: string;
  recommendations: string;
}

interface EvaluationData {
  scores: EvaluationScores;
  evaluationSummary: string;
  chapterCritiques: Critique[];
  autoCorrectionSuggestion: string;
}

const SAMPLE_TOPICS = [
  {
    topic: "Tác động của Trí tuệ nhân tạo (AI) đến năng suất lao động tri thức và tái cấu trúc thị trường việc làm tại Việt Nam",
    objectives: "Đánh giá mức độ ảnh hưởng của AI tạo sinh đối với hiệu suất làm việc của nhân sự ngành công nghệ, tài chính và giáo dục; đề xuất hàm ý chính sách phát triển nguồn nhân lực.",
    scope: "Thị trường lao động tri thức tại Hà Nội và TP. Hồ Chí Minh giai đoạn 2023 - 2026."
  },
  {
    topic: "Chuyển đổi số trong quản trị tài chính công: Kinh nghiệm quốc tế và bài học cho các đô thị lớn tại Việt Nam",
    objectives: "Nghiên cứu khung pháp lý và giải pháp công nghệ số hóa ngân sách nhà nước, nâng cao tính minh bạch và hiệu quả phân bổ ngân sách.",
    scope: "Các cơ quan tài chính công cấp tỉnh tại TP.HCM, Đà Nẵng và Cần Thơ."
  },
  {
    topic: "Ứng dụng mô hình học máy (Machine Learning) và dữ liệu lớn trong dự báo biến động thị trường năng lượng tái tạo",
    objectives: "Xây dựng mô hình dự báo công suất phát điện mặt trời và gió dựa trên dữ liệu khí tượng thời gian thực.",
    scope: "Hệ thống điện mặt trời miền Trung và điện gió Tây Nguyên."
  }
];

interface ProjectItem {
  id: string;
  title: string;
  updatedAt: string;
  state: any;
}

export default function App() {
  const PROJECTS_STORAGE_KEY = 'ai_research_studio_all_projects_v1';
  const CURRENT_PROJECT_ID_KEY = 'ai_research_studio_current_id_v1';

  const initialProjects: ProjectItem[] = (() => {
    try {
      const stored = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    return [
      {
        id: 'proj_' + Date.now(),
        title: SAMPLE_TOPICS[0].topic,
        updatedAt: new Date().toISOString(),
        state: null
      }
    ];
  })();

  const [projects, setProjects] = useState<ProjectItem[]>(initialProjects);
  const [currentProjectId, setCurrentProjectId] = useState<string>(() => {
    try {
      const curr = localStorage.getItem(CURRENT_PROJECT_ID_KEY);
      if (curr && initialProjects.some(p => p.id === curr)) return curr;
    } catch (e) {}
    return initialProjects[0].id;
  });

  const currentProj = projects.find(p => p.id === currentProjectId) || projects[0];
  const savedState = currentProj?.state || null;

  const [activeLayer, setActiveLayer] = useState<number>(savedState?.activeLayer || 1);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' } | null>(null);

  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);
  const [apiKeyInput, setApiKeyInput] = useState<string>(() => {
    try {
      return localStorage.getItem('gemini_api_keys') || '';
    } catch (e) {
      return '';
    }
  });

  const [showKeys, setShowKeys] = useState<boolean>(false);
  const [activeKeyIndex, setActiveKeyIndex] = useState<number>(0);
  const [keyStatuses, setKeyStatuses] = useState<Record<number, 'active' | 'ready' | 'rate_limited'>>({});
  const [keyPoolLogs, setKeyPoolLogs] = useState<Array<{ time: string; message: string; type: 'info' | 'success' | 'warn' | 'error' }>>([
    { time: new Date().toLocaleTimeString(), message: 'Hệ thống Key Pool khởi tạo thành công.', type: 'info' }
  ]);

  const addLog = (message: string, type: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setKeyPoolLogs(prev => [
      { time: new Date().toLocaleTimeString(), message, type },
      ...prev.slice(0, 49)
    ]);
  };

  const parseKeys = (str: string) => {
    return str.split(/[,\n]+/).map(k => k.trim()).filter(k => k.length > 0);
  };

  const saveApiKeyPool = () => {
    localStorage.setItem('gemini_api_keys', apiKeyInput.trim());
    setShowApiKeyModal(false);
    const keys = parseKeys(apiKeyInput);
    addLog(`Đã lưu và kích hoạt kho khóa API với ${keys.length} key.`, 'success');
    showToast(`Đã lưu kho khóa API với ${keys.length} key thành công!`, 'success');
  };

  const rotateKeyManual = () => {
    const keys = parseKeys(apiKeyInput);
    if (keys.length <= 1) {
      showToast('Cần có ít nhất 2 API Key trong pool để xoay vòng thủ công!', 'error');
      addLog('Xoay vòng thủ công thất bại: Số lượng key <= 1.', 'warn');
      return;
    }
    const nextIdx = (activeKeyIndex + 1) % keys.length;
    setActiveKeyIndex(nextIdx);
    addLog(`Đã xoay vòng thủ công sang Key #${nextIdx + 1}`, 'warn');
    showToast(`Đã chuyển sang Key #${nextIdx + 1}`, 'success');
  };

  const clearKeyPool = () => {
    setApiKeyInput('');
    localStorage.removeItem('gemini_api_keys');
    setActiveKeyIndex(0);
    setKeyStatuses({});
    addLog('Đã xóa toàn bộ kho khóa API Pool.', 'warn');
    showToast('Đã xóa kho khóa API Pool!', 'success');
  };

  const apiFetch = async (url: string, bodyData: any) => {
    const keys = localStorage.getItem('gemini_api_keys') || '';
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-keys': keys
      },
      body: JSON.stringify(bodyData)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Lỗi server');
    return data;
  };

  // Layer 1 State
  const [topic, setTopic] = useState<string>(savedState?.topic || SAMPLE_TOPICS[0].topic);
  const [objectives, setObjectives] = useState<string>(savedState?.objectives || SAMPLE_TOPICS[0].objectives);
  const [scope, setScope] = useState<string>(savedState?.scope || SAMPLE_TOPICS[0].scope);
  const [localData, setLocalData] = useState<string>(savedState?.localData || '');
  const [literatureReview, setLiteratureReview] = useState<string>(savedState?.literatureReview || 'Tổng quan tình hình nghiên cứu về đề tài cho thấy các khoảng trống lý luận và thực tiễn cần được giải quyết...');
  const [coreReferences, setCoreReferences] = useState<ReferenceItem[]>(savedState?.coreReferences || [
    {
      apa: "Smith, J. R., & Johnson, A. B. (2024). Modern research methodologies in empirical studies. Journal of Academic Research, 18(4), 215-230.",
      summary: "Cung cấp khung phương pháp luận tiêu chuẩn quốc tế cho việc thu thập và phân tích dữ liệu."
    },
    {
      apa: "Nguyễn, Văn H. (2025). Đổi mới và phát triển bền vững trong kỷ nguyên số. Nhà xuất bản Khoa học Kỹ thuật.",
      summary: "Làm rõ các luận điểm cốt lõi về tác động của công nghệ và chính sách quản lý."
    }
  ]);

  // Layer 2 State & Configurable International Panel
  const AVAILABLE_EXPERT_ROLES = [
    "Chuyên gia Chính trị học & Quan hệ Quốc tế",
    "Chuyên gia Kinh tế Chính trị Quốc tế (IPE)",
    "Chuyên gia Kinh tế học Thuần túy & Lượng hóa",
    "Chuyên gia Kinh tế Quốc tế & Thương mại",
    "Chuyên gia Chính sách Công & Quản trị"
  ];
  const [selectedExpertRoles, setSelectedExpertRoles] = useState<string[]>(savedState?.selectedExpertRoles || AVAILABLE_EXPERT_ROLES);
  const [customExpertName, setCustomExpertName] = useState<string>(savedState?.customExpertName || '');
  const [customExpertField, setCustomExpertField] = useState<string>(savedState?.customExpertField || '');
  const [synthesisAndTension, setSynthesisAndTension] = useState<string>(savedState?.synthesisAndTension || 'Khối tổng hợp điểm giao thoa và xung đột quan điểm giữa các chuyên gia...');
  const [expertDecisions, setExpertDecisions] = useState<Record<string, { decision: 'main' | 'theory' | 'skip'; rebuttal: string }>>(savedState?.expertDecisions || {});

  const [experts, setExperts] = useState<Expert[]>(savedState?.experts || [
    {
      expertName: "GS.TS. Nguyễn Văn A",
      role: "Chuyên gia Phương pháp luận",
      avatar: "A",
      feedback: "Phương pháp nghiên cứu cần làm rõ hơn cơ sở chọn mẫu và công cụ đo lường thực nghiệm.",
      questions: ["Phương pháp thu thập dữ liệu có đại diện cho tổng thể không?", "Có kiểm định độ tin cậy của thang đo chưa?"],
      suggestions: ["Bổ sung mô hình kinh tế lượng hoặc ma trận tương quan.", "Làm rõ giả thuyết nghiên cứu."]
    },
    {
      expertName: "PGS.TS. Trần Thị B",
      role: "Chuyên gia Chuyên ngành",
      avatar: "B",
      feedback: "Khung lý thuyết đã bám sát đề tài nhưng cần cập nhật các tài liệu quốc tế mới nhất trong 3 năm gần đây.",
      questions: ["Khoảng trống nghiên cứu so với các công trình quốc tế là gì?"],
      suggestions: ["Mở rộng phạm vi đối chiếu với các quốc gia trong khu vực."]
    },
    {
      expertName: "TS. Lê Văn C",
      role: "Chuyên gia Chính sách & Thực tiễn",
      avatar: "C",
      feedback: "Hàm ý chính sách cần gắn liền với bối cảnh chuyển đổi số và thực tiễn quản lý tại Việt Nam.",
      questions: ["Tính khả thi của các khuyến nghị chính sách đến đâu?"],
      suggestions: ["Đề xuất lộ trình thực thi theo từng giai đoạn cụ thể."]
    }
  ]);

  // Layer 3 State & Methodology Selector
  const [methodology, setMethodology] = useState<'qualitative' | 'quantitative' | 'mixed'>(savedState?.methodology || 'mixed');
  const [selectedTechniques, setSelectedTechniques] = useState<string[]>(savedState?.selectedTechniques || [
    "Thiết kế Giải thích Tuần tự (Explanatory Sequential)",
    "Đối chiếu tam giác (Triangulation Design)"
  ]);
  const [dataSource, setDataSource] = useState<string>(savedState?.dataSource || "Dữ liệu vĩ mô World Bank / UN Comtrade + Văn bản chính sách 2021–2026");
  const [coreVariables, setCoreVariables] = useState<string>(savedState?.coreVariables || "Chuyển đổi số, Hiệu quả quản trị, Năng suất lao động");

  const TECHNIQUES_MAP = {
    qualitative: [
      "Phân tích nội dung & diễn ngôn chính sách (Content/Discourse Analysis)",
      "Truy vết quy trình (Process Tracing)",
      "Nghiên cứu tình huống điển hình (Case Study)",
      "So sánh thể chế (Comparative Institutional Analysis)"
    ],
    quantitative: [
      "Mô hình Kinh tế lượng dữ liệu bảng (Panel Data: FEM/REM)",
      "Đánh giá tác động chính sách (DID, Event Study)",
      "Mô hình Trọng lực thương mại (Gravity Model)",
      "Thống kê mô tả & Phân tích nhân tố (EFA/CFA/SEM)"
    ],
    mixed: [
      "Thiết kế Giải thích Tuần tự (Explanatory Sequential)",
      "Thiết kế Khám phá Tuần tự (Exploratory Sequential)",
      "Đối chiếu tam giác (Triangulation Design)"
    ]
  };

  const [outline, setOutline] = useState<OutlineData | null>(savedState?.outline || {
    totalWordTarget: 12500,
    chapters: [
      {
        chapterNumber: 1,
        chapterTitle: "Chương 1: Cơ sở lý luận và tổng quan nghiên cứu",
        sections: [
          { id: "1.1", title: "1.1. Các khái niệm cơ bản và khung lý thuyết nền tảng", wordTarget: 1500, description: "Làm rõ các khái niệm cốt lõi và lý thuyết áp dụng." },
          { id: "1.2", title: "1.2. Tổng quan các công trình nghiên cứu trong và ngoài nước", wordTarget: 2000, description: "Đánh giá các nghiên cứu trước và chỉ ra khoảng trống." }
        ]
      },
      {
        chapterNumber: 2,
        chapterTitle: "Chương 2: Phương pháp luận và phương pháp nghiên cứu",
        sections: [
          { id: "2.1", title: "2.1. Phương pháp nghiên cứu định tính và định lượng", wordTarget: 1500, description: "Thiết kế nghiên cứu, mô hình và phương pháp phân tích." },
          { id: "2.2", title: "2.2. Thu thập và xử lý dữ liệu", wordTarget: 1500, description: "Nguồn dữ liệu, cỡ mẫu và quy trình xử lý số liệu." }
        ]
      },
      {
        chapterNumber: 3,
        chapterTitle: "Chương 3: Kết quả nghiên cứu và thảo luận",
        sections: [
          { id: "3.1", title: "3.1. Phân tích thực trạng và kết quả thực nghiệm", wordTarget: 3000, description: "Trình bày kết quả phân tích chi tiết." },
          { id: "3.2", title: "3.2. Thảo luận các phát hiện chính", wordTarget: 1500, description: "So sánh với các nghiên cứu trước và lý giải nguyên nhân." }
        ]
      },
      {
        chapterNumber: 4,
        chapterTitle: "Chương 4: Kết luận và hàm ý chính sách",
        sections: [
          { id: "4.1", title: "4.1. Kết luận chung về công trình nghiên cứu", wordTarget: 500, description: "Tóm tắt các đóng góp chính của đề tài." },
          { id: "4.2", title: "4.2. Hàm ý chính sách và kiến nghị", wordTarget: 1000, description: "Các giải pháp và khuyến nghị thực tiễn." }
        ]
      }
    ]
  });

  // Layer 4 State
  const [selectedSectionId, setSelectedSectionId] = useState<string>('1.1');
  const [sectionNotes, setSectionNotes] = useState<Record<string, string>>({});
  const [sectionContents, setSectionContents] = useState<Record<string, string>>({});

  // Layer 5 State
  const [evaluation, setEvaluation] = useState<EvaluationData | null>({
    scores: { logic: 8.8, dataReliability: 8.5, noveltyAndPolicy: 9.0, overall: 8.8 },
    evaluationSummary: "Bản thảo đạt chất lượng học thuật cao, bố cục chặt chẽ và có nhiều đóng góp mới.",
    chapterCritiques: [
      { chapter: "Chương 1", strengths: "Lý luận sắc bén", weaknesses: "Cần bổ sung thêm tài liệu gần đây", recommendations: "Cập nhật thêm trích dẫn." }
    ],
    autoCorrectionSuggestion: "Đã sẵn sàng để xuất bản và tối ưu hóa văn phong."
  });

  // Layer 6 State
  const [revisedManuscript, setRevisedManuscript] = useState<string>('');

  const showToast = (message: string, type: 'error' | 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000);
  };

  const loadSample = (index: number) => {
    setTopic(SAMPLE_TOPICS[index].topic);
    setObjectives(SAMPLE_TOPICS[index].objectives);
    setScope(SAMPLE_TOPICS[index].scope);
    showToast(`Đã điền nhanh đề tài mẫu ${index + 1}!`, 'success');
  };

  useEffect(() => {
    try {
      const currentState = {
        activeLayer,
        topic,
        objectives,
        scope,
        localData,
        literatureReview,
        coreReferences,
        selectedExpertRoles,
        customExpertName,
        customExpertField,
        synthesisAndTension,
        expertDecisions,
        experts,
        methodology,
        selectedTechniques,
        dataSource,
        coreVariables,
        outline,
        selectedSectionId,
        sectionNotes,
        sectionContents,
        evaluation,
        revisedManuscript
      };

      const updatedProjects = projects.map(p => {
        if (p.id === currentProjectId) {
          return {
            ...p,
            title: topic ? (topic.length > 60 ? topic.substring(0, 60) + '...' : topic) : 'Đề tài nghiên cứu mới',
            updatedAt: new Date().toISOString(),
            state: currentState
          };
        }
        return p;
      });

      setProjects(updatedProjects);
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(updatedProjects));
      localStorage.setItem(CURRENT_PROJECT_ID_KEY, currentProjectId);
    } catch (e) {
      console.error('Failed to save projects', e);
    }
  }, [
    activeLayer, topic, objectives, scope, localData, literatureReview, 
    coreReferences, selectedExpertRoles, customExpertName, customExpertField,
    synthesisAndTension, expertDecisions, experts, methodology, selectedTechniques,
    dataSource, coreVariables, outline, selectedSectionId, sectionNotes,
    sectionContents, evaluation, revisedManuscript, currentProjectId
  ]);

  const handleNewProject = () => {
    const newTitle = prompt("Nhập tên / tiêu đề đề tài nghiên cứu mới:", "Nghiên cứu khoa học chuyên sâu mới");
    if (newTitle === null) return;

    const newId = 'proj_' + Date.now();
    const newProj: ProjectItem = {
      id: newId,
      title: newTitle || 'Nghiên cứu khoa học chuyên sâu mới',
      updatedAt: new Date().toISOString(),
      state: {
        activeLayer: 1,
        topic: newTitle || 'Đề tài nghiên cứu mới',
        objectives: 'Mục tiêu nghiên cứu chính...',
        scope: 'Phạm vi nghiên cứu...',
        localData: '',
        literatureReview: 'Tổng quan tình hình nghiên cứu về đề tài...',
        coreReferences: [],
        experts: [],
        methodology: 'mixed',
        selectedTechniques: ["Thiết kế Giải thích Tuần tự (Explanatory Sequential)"],
        dataSource: "Dữ liệu vĩ mô World Bank / UN Comtrade",
        coreVariables: "Chuyển đổi số, Hiệu quả quản trị",
        outline: null,
        selectedSectionId: '1.1',
        sectionNotes: {},
        sectionContents: {},
        evaluation: null,
        revisedManuscript: ''
      }
    };

    const updated = [newProj, ...projects];
    setProjects(updated);
    setCurrentProjectId(newId);

    setActiveLayer(1);
    setTopic(newProj.state.topic);
    setObjectives(newProj.state.objectives);
    setScope(newProj.state.scope);
    setLocalData('');
    setLiteratureReview(newProj.state.literatureReview);
    setCoreReferences([]);
    setExperts([]);
    setOutline(null);
    setSectionNotes({});
    setSectionContents({});
    setEvaluation(null);
    setRevisedManuscript('');

    showToast('Đã tạo và mở dự án nghiên cứu mới thành công!', 'success');
  };

  const handleSwitchProject = (id: string) => {
    const target = projects.find(p => p.id === id);
    if (!target) return;
    setCurrentProjectId(id);
    const st = target.state;
    if (st) {
      setActiveLayer(st.activeLayer || 1);
      setTopic(st.topic || '');
      setObjectives(st.objectives || '');
      setScope(st.scope || '');
      setLocalData(st.localData || '');
      setLiteratureReview(st.literatureReview || '');
      setCoreReferences(st.coreReferences || []);
      setExperts(st.experts || []);
      setMethodology(st.methodology || 'mixed');
      setSelectedTechniques(st.selectedTechniques || []);
      setDataSource(st.dataSource || '');
      setCoreVariables(st.coreVariables || '');
      setOutline(st.outline || null);
      setSelectedSectionId(st.selectedSectionId || '1.1');
      setSectionNotes(st.sectionNotes || {});
      setSectionContents(st.sectionContents || {});
      setEvaluation(st.evaluation || null);
      setRevisedManuscript(st.revisedManuscript || '');
    }
    showToast(`Đã mở dự án: "${target.title.substring(0, 30)}..."`, 'success');
  };

  const handleDeleteProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (projects.length <= 1) {
      showToast('Cần giữ lại ít nhất một dự án trong hệ thống!', 'error');
      return;
    }
    if (window.confirm("Bạn có chắc chắn muốn xóa dự án này?")) {
      const updated = projects.filter(p => p.id !== id);
      setProjects(updated);
      if (currentProjectId === id) {
        handleSwitchProject(updated[0].id);
      }
      showToast('Đã xóa dự án thành công!', 'success');
    }
  };

  // API Call: Layer 1 with Error Handling & Toast
  const handleRunLayer1 = async () => {
    if (!topic.trim() || !objectives.trim()) {
      setError('Vui lòng không để trống Tên đề tài và Mục tiêu nghiên cứu.');
      showToast('Vui lòng điền đầy đủ Tên đề tài và Mục tiêu nghiên cứu!', 'error');
      return;
    }
    setError(null);
    setLoading(true);
    setLoadingMessage('AI đang phân tích đề tài và tổng hợp tài liệu tham khảo chuẩn APA 7...');
    
    try {
      const data = await apiFetch('/api/research/layer1', { topic, objectives, scope, localData });
      setLiteratureReview(data.literatureReview || '');
      setCoreReferences(data.coreReferences || []);
      showToast('Đã hoàn thành Tổng quan Tài liệu & APA 7 thành công!', 'success');
    } catch (err: any) {
      const errMessage = err.message || 'Lỗi kết nối AI: Vui lòng thử lại hoặc kiểm tra nội dung đầu vào';
      setError(errMessage);
      showToast(errMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  // API Call: Layer 2
  const handleRunLayer2 = async () => {
    setError(null);
    setLoading(true);
    setLoadingMessage('Hội đồng Chuyên gia Quốc tế Đa ngành đang tiến hành phản biện Vòng 1 & Vòng 2...');
    try {
      const expertList = [...selectedExpertRoles];
      if (customExpertName && customExpertField) {
        expertList.push(`${customExpertName} (${customExpertField})`);
      }
      const data = await apiFetch('/api/research/layer2', { topic, objectives, literatureReview, selectedExperts: expertList });
      setExperts(data.experts || []);
      setSynthesisAndTension(data.synthesisAndTension || '');
      showToast('Hội đồng Chuyên gia Quốc tế đã hoàn thành phiên phản biện chéo!', 'success');
    } catch (err: any) {
      showToast('Lỗi khi triệu tập hội đồng chuyên gia: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // API Call: Layer 3
  const handleRunLayer3 = async () => {
    setError(null);
    setLoading(true);
    setLoadingMessage('AI đang tổng hợp đề cương chi tiết định mức 10.000 - 15.000 từ theo phương pháp đã chọn...');
    try {
      const data = await apiFetch('/api/research/layer3', { 
        topic, 
        objectives, 
        expertFeedback: experts,
        methodology,
        selectedTechniques,
        dataSource,
        coreVariables
      });
      setOutline(data);
      if (data.chapters?.[0]?.sections?.[0]) {
        setSelectedSectionId(data.chapters[0].sections[0].id);
      }
      showToast('Đã xây dựng xong Đề cương Chi tiết chuẩn phương pháp luận!', 'success');
    } catch (err: any) {
      showToast('Lỗi khi xây dựng đề cương: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Helper to get previous context
  const getPreviousContextForSection = (currentSecId: string) => {
    if (!outline) return '';
    let context = '';
    let foundCurrent = false;
    for (const ch of outline.chapters) {
      for (const sec of ch.sections) {
        if (sec.id === currentSecId) {
          foundCurrent = true;
          break;
        }
        if (sectionContents[sec.id]) {
          context += `[Mục ${sec.title}]: ${sectionContents[sec.id].substring(0, 300)}...\n`;
        }
      }
      if (foundCurrent) break;
    }
    return context || 'Phần mở đầu nghiên cứu.';
  };

  // API Call: Layer 4 (Single Section Writing)
  const handleWriteSection = async (section: Section) => {
    setError(null);
    setLoading(true);
    setLoadingMessage(`AI đang viết tiểu mục (bảo toàn ngữ cảnh): ${section.title}...`);
    try {
      const previousContext = getPreviousContextForSection(section.id);
      const data = await apiFetch('/api/research/layer4', {
        topic,
        objectives,
        literatureReview,
        expertFeedback: experts,
        methodology,
        dataSource,
        coreVariables,
        sectionTitle: section.title,
        wordTarget: section.wordTarget,
        localNotes: sectionNotes[section.id] || '',
        previousContext
      });
      setSectionContents(prev => ({
        ...prev,
        [section.id]: data.content
      }));
      showToast(`Đã viết xong tiểu mục: ${section.title}`, 'success');
    } catch (err: any) {
      showToast('Lỗi khi viết tiểu mục: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Batch Write All Sections
  const handleBatchWrite = async () => {
    if (!outline) return;
    setError(null);
    setLoading(true);
    try {
      let count = 1;
      const totalSections = outline.chapters.reduce((acc, ch) => acc + ch.sections.length, 0);
      
      for (const ch of outline.chapters) {
        for (const sec of ch.sections) {
          setLoadingMessage(`Đang viết tự động tiểu mục (${count}/${totalSections}): ${sec.title}...`);
          const previousContext = getPreviousContextForSection(sec.id);
          const data = await apiFetch('/api/research/layer4', {
            topic,
            objectives,
            literatureReview,
            expertFeedback: experts,
            methodology,
            dataSource,
            coreVariables,
            sectionTitle: sec.title,
            wordTarget: sec.wordTarget,
            localNotes: sectionNotes[sec.id] || '',
            previousContext
          });
          if (data && data.content) {
            setSectionContents(prev => ({
              ...prev,
              [sec.id]: data.content
            }));
          }
          count++;
        }
      }
      showToast('Đã hoàn thành viết tự động tất cả tiểu mục!', 'success');
    } catch (err: any) {
      showToast('Lỗi khi viết hàng loạt: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Get Full Manuscript Text
  const getFullManuscript = () => {
    if (!outline) return literatureReview;
    let fullText = `# ${topic}\n\n## Tổng quan tình hình nghiên cứu\n${literatureReview}\n\n`;
    for (const ch of outline.chapters) {
      fullText += `\n# ${ch.chapterTitle}\n\n`;
      for (const sec of ch.sections) {
        fullText += `## ${sec.title}\n\n${sectionContents[sec.id] || '*[Chưa có nội dung]*'}\n\n`;
      }
    }
    return fullText;
  };

  // API Call: Layer 5 (Peer Review)
  const handleRunLayer5 = async () => {
    setError(null);
    setLoading(true);
    setLoadingMessage('Hội đồng Thẩm định đang chấm điểm và đánh giá bản thảo...');
    try {
      const fullManuscript = getFullManuscript();
      const data = await apiFetch('/api/research/layer5', { topic, fullManuscript });
      setEvaluation(data);
      showToast('Đã hoàn thành thẩm định bản thảo!', 'success');
    } catch (err: any) {
      showToast('Lỗi khi thẩm định: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // API Call: Layer 6 (Auto-Revision)
  const handleRunLayer6Revise = async () => {
    setError(null);
    setLoading(true);
    setLoadingMessage('AI đang tự động hiệu chỉnh và nâng cấp toàn bộ bản thảo...');
    try {
      const fullManuscript = getFullManuscript();
      const data = await apiFetch('/api/research/layer6/revise', { fullManuscript, critiqueNotes: evaluation });
      setRevisedManuscript(data.revisedManuscript || fullManuscript);
      showToast('Đã hoàn thành hiệu chỉnh toàn văn bản thảo chuẩn Scopus/ISI!', 'success');
    } catch (err: any) {
      showToast('Lỗi khi hiệu chỉnh: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  // Export Word (.doc)
  const handleDownloadWord = () => {
    const textToExport = revisedManuscript || getFullManuscript();
    const blob = new Blob(['\ufeff' + textToExport], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AI_Research_Studio_${Date.now()}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống tệp Word thành công!', 'success');
  };

  const totalWordsWritten = Object.values(sectionContents).reduce((acc, curr) => {
    return acc + (curr ? curr.split(/\s+/).length : 0);
  }, 0) + (literatureReview ? literatureReview.split(/\s+/).length : 0);

  const totalWordsTarget = outline?.totalWordTarget || 12500;
  const estimatedPages = Math.round(totalWordsWritten / 350);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Toast Alert */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl flex items-center space-x-3 text-sm font-medium border animate-bounce ${
          toast.type === 'error' 
            ? 'bg-red-950/90 text-red-200 border-red-500/50 shadow-red-500/20' 
            : 'bg-emerald-950/90 text-emerald-200 border-emerald-500/50 shadow-emerald-500/20'
        }`}>
          {toast.type === 'error' ? <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" /> : <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-600 p-2.5 rounded-xl shadow-lg shadow-indigo-500/30 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
              AI Research Studio
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-medium border border-indigo-500/30">
                6-Layer Academic Engine
              </span>
            </h1>
            <p className="text-xs text-slate-400">Hệ thống nghiên cứu khoa học chuyên sâu tích hợp Gemini API chuẩn học thuật</p>
          </div>
        </div>

        {/* Project Switcher & New Project */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
            <span className="text-xs text-slate-400 font-medium">Dự án:</span>
            <select
              value={currentProjectId}
              onChange={(e) => handleSwitchProject(e.target.value)}
              className="bg-transparent text-xs text-indigo-300 font-semibold focus:outline-none max-w-[240px] truncate cursor-pointer"
            >
              {projects.map(p => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                  {p.title}
                </option>
              ))}
            </select>
            {projects.length > 1 && (
              <button
                onClick={(e) => handleDeleteProject(currentProjectId, e)}
                className="text-slate-500 hover:text-red-400 text-xs ml-1 p-1"
                title="Xóa dự án hiện tại"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowApiKeyModal(true)}
              className="px-3 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-indigo-300 rounded-xl font-medium flex items-center space-x-1.5 border border-indigo-500/30 transition"
              title="Quản lý Kho Khóa API (Key Pool)"
            >
              <Zap className="w-4 h-4 text-indigo-400" />
              <span>Kho Key Pool</span>
            </button>
            <button
              onClick={handleNewProject}
              className="px-4 py-2 text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium flex items-center space-x-1.5 shadow-lg shadow-indigo-600/30 transition"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo dự án mới</span>
            </button>
          </div>
        </div>
      </header>

      {/* Flexible Step Navigation Bar (Unlocked) */}
      <div className="bg-slate-900/80 border-b border-slate-800 backdrop-blur px-6 py-3 overflow-x-auto">
        <div className="max-w-7xl mx-auto flex items-center justify-between min-w-[850px]">
          {[
            { id: 1, title: 'Lớp 1: Khởi tạo & Tài liệu', icon: BookOpen },
            { id: 2, title: 'Lớp 2: Hội đồng Chuyên gia', icon: Users },
            { id: 3, title: 'Lớp 3: Đề cương Chi tiết', icon: FileText },
            { id: 4, title: 'Lớp 4: Triển khai Tiểu mục', icon: PenTool },
            { id: 5, title: 'Lớp 5: Hội đồng Thẩm định', icon: Award },
            { id: 6, title: 'Lớp 6: Hoàn thiện & Xuất Bản', icon: Printer },
          ].map((layer) => {
            const Icon = layer.icon;
            const isActive = activeLayer === layer.id;
            return (
              <button
                key={layer.id}
                onClick={() => setActiveLayer(layer.id)}
                className={`flex items-center space-x-2.5 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                <div className={`p-1 rounded-lg ${isActive ? 'bg-indigo-700' : 'bg-slate-800'}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span>{layer.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Container */}
      <main className="flex-1 max-w-[1700px] w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Sidebar: API Key Pool & Activity Log */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 sticky top-24">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-indigo-400" />
                Kho Khóa API Pool
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-medium border border-indigo-500/30">
                {parseKeys(apiKeyInput).length} Key(s)
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Danh sách API Key</span>
                  <button 
                    onClick={() => setShowKeys(!showKeys)}
                    className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                  >
                    {showKeys ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showKeys ? 'Ẩn' : 'Hiện'}</span>
                  </button>
                </label>
                <textarea
                  rows={4}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="AIzaSyA..., AIzaSyB..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={saveApiKeyPool}
                  className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl shadow-md shadow-indigo-600/30 transition flex items-center justify-center space-x-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Lưu & Kích hoạt</span>
                </button>
                <button
                  onClick={rotateKeyManual}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition"
                  title="Xoay Key thủ công"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
                </button>
                <button
                  onClick={clearKeyPool}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-red-300 text-xs font-medium rounded-xl border border-slate-700 transition"
                  title="Xóa Pool"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Status Tags for each key */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Trạng thái Kho Khóa:</span>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {parseKeys(apiKeyInput).length === 0 ? (
                    <div className="text-xs text-slate-500 italic p-2 bg-slate-950 rounded-lg">
                      Đang dùng khóa mặc định môi trường.
                    </div>
                  ) : (
                    parseKeys(apiKeyInput).map((k, idx) => {
                      const isActive = idx === (activeKeyIndex % parseKeys(apiKeyInput).length);
                      const isRateLimited = keyStatuses[idx] === 'rate_limited';
                      return (
                        <div key={idx} className="flex items-center justify-between p-2 bg-slate-950 rounded-lg text-xs border border-slate-800/80">
                          <span className="font-mono text-slate-300 truncate max-w-[140px]">
                            Key #{idx + 1}: {showKeys ? k : k.substring(0, 6) + '...'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                            isActive 
                              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' 
                              : isRateLimited 
                              ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          }`}>
                            {isActive ? '[Đang dùng]' : isRateLimited ? '[Tạm nghỉ 429]' : '[Sẵn sàng]'}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* AI Activity Log */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Nhật ký Hoạt động AI:</span>
                <div className="bg-slate-950 rounded-xl p-2.5 font-mono text-[11px] text-slate-300 space-y-1 max-h-48 overflow-y-auto border border-slate-800">
                  {keyPoolLogs.length === 0 ? (
                    <div className="text-slate-500 italic">Chưa có hoạt động xoay vòng.</div>
                  ) : (
                    keyPoolLogs.map((log, lIdx) => (
                      <div key={lIdx} className={`leading-relaxed ${log.type === 'warn' ? 'text-amber-300' : log.type === 'error' ? 'text-red-300' : 'text-slate-300'}`}>
                        <span className="text-slate-500">[{log.time}]</span> {log.message}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="lg:col-span-3 space-y-6">
          {error && (
            <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 flex items-center justify-between shadow-lg shadow-red-500/10">
              <div className="flex items-center space-x-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-400" />
                <span className="text-sm font-medium">{error}</span>
              </div>
              <button 
                onClick={() => setError(null)}
                className="text-xs px-3 py-1 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-lg transition"
              >
                Đóng
              </button>
            </div>
          )}

          {loading && (
            <div className="my-12 flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-indigo-400 animate-pulse" />
                </div>
              </div>
              <p className="text-indigo-300 font-medium text-sm animate-pulse">{loadingMessage}</p>
            </div>
          )}

        {/* LAYER 1 */}
        {!loading && activeLayer === 1 && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
                <div className="flex items-center space-x-3">
                  <div className="p-3 bg-indigo-600/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Lớp 1 — Khởi tạo & Tổng quan Tài liệu</h2>
                    <p className="text-xs text-slate-400">Nhập đề tài nghiên cứu, mục tiêu, phạm vi và nạp tài liệu tham khảo cục bộ</p>
                  </div>
                </div>
                <button
                  onClick={() => loadSample(0)}
                  className="px-4 py-2 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-medium flex items-center space-x-2 transition"
                >
                  <Zap className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Điền nhanh đề tài mẫu</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Tên Đề tài Nghiên cứu Khoa học <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    rows={2}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className={`w-full bg-slate-950 border rounded-xl px-4 py-3 text-sm text-white focus:outline-none ${
                      !topic.trim() ? 'border-red-500 shadow-lg shadow-red-500/20' : 'border-slate-800 focus:border-indigo-500'
                    }`}
                    placeholder="Nhập tên đề tài..."
                  />
                  {!topic.trim() && <p className="text-xs text-red-400 mt-1">Trường này không được để trống.</p>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                      Mục tiêu Nghiên cứu <span className="text-red-400">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={objectives}
                      onChange={(e) => setObjectives(e.target.value)}
                      className={`w-full bg-slate-950 border rounded-xl px-4 py-3 text-sm text-white focus:outline-none ${
                        !objectives.trim() ? 'border-red-500 shadow-lg shadow-red-500/20' : 'border-slate-800 focus:border-indigo-500'
                      }`}
                      placeholder="Mục tiêu tổng quát và cụ thể..."
                    />
                    {!objectives.trim() && <p className="text-xs text-red-400 mt-1">Trường này không được để trống.</p>}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                      Phạm vi & Đối tượng Nghiên cứu
                    </label>
                    <textarea
                      rows={3}
                      value={scope}
                      onChange={(e) => setScope(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500"
                      placeholder="Không gian, thời gian, đối tượng..."
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Nạp dữ liệu / Tài liệu tham khảo cục bộ (.txt, .md, .csv) hoặc dán văn bản
                  </label>
                  <textarea
                    rows={4}
                    value={localData}
                    onChange={(e) => setLocalData(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 font-mono"
                    placeholder="Dán các đoạn tài liệu tham khảo, số liệu thô hoặc kết quả khảo sát tại đây..."
                  />
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    onClick={handleRunLayer1}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition"
                  >
                    <span>Kích hoạt AI Viết Tổng quan & Tài liệu APA 7</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {literatureReview && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <h3 className="text-md font-bold text-white flex items-center gap-2">
                    <BookMarked className="w-5 h-5 text-indigo-400" />
                    Kết quả Tổng quan Tình hình Nghiên cứu & Danh mục Tài liệu APA 7
                  </h3>
                  <button
                    onClick={() => setActiveLayer(2)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg flex items-center space-x-1.5 transition"
                  >
                    <span>Chuyển sang Lớp 2 (Hội đồng Chuyên gia)</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="prose prose-invert max-w-none text-sm leading-relaxed bg-slate-950 p-6 rounded-xl border border-slate-800 whitespace-pre-line">
                  {literatureReview}
                </div>

                {coreReferences.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                      Tài liệu tham khảo cốt lõi chuẩn APA 7 ({coreReferences.length})
                    </h4>
                    <div className="space-y-3">
                      {coreReferences.map((ref, idx) => (
                        <div key={idx} className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm">
                          <p className="font-semibold text-indigo-300">{idx + 1}. {ref.apa}</p>
                          <p className="text-xs text-slate-400 mt-1">Đóng góp: {ref.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* LAYER 2 */}
        {!loading && activeLayer === 2 && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Lớp 2 — Hội đồng Chuyên gia Quốc tế Đa ngành (ERC / REF Model)</h2>
                <p className="text-xs text-slate-400">Cấu hình hội đồng quốc tế, phản biện chéo 2 vòng và đóng gói dữ liệu sang Bước 3</p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleRunLayer2}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition"
                >
                  <Users className="w-4 h-4" />
                  <span>Triệu tập Hội đồng Quốc tế</span>
                </button>
                <button
                  onClick={() => setActiveLayer(3)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-xl shadow-lg flex items-center space-x-2 transition"
                >
                  <span>Chuyển sang Đề cương (Lớp 3)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Module 1: Expert Panel Selector */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" />
                1. Bộ chọn Thành viên Hội đồng Chuyên gia Quốc tế (Chọn 3 - 6 chuyên gia)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {AVAILABLE_EXPERT_ROLES.map((role, idx) => {
                  const isChecked = selectedExpertRoles.includes(role);
                  return (
                    <label
                      key={idx}
                      className={`p-3.5 rounded-xl border flex items-center space-x-3 cursor-pointer transition ${
                        isChecked 
                          ? 'bg-slate-950 border-indigo-500/50 text-white' 
                          : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:bg-slate-800/30'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedExpertRoles([...selectedExpertRoles, role]);
                          } else {
                            if (selectedExpertRoles.length <= 3) {
                              showToast('Hội đồng cần tối thiểu 3 chuyên gia!', 'error');
                              return;
                            }
                            setSelectedExpertRoles(selectedExpertRoles.filter(r => r !== role));
                          }
                        }}
                        className="rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs font-medium">{role}</span>
                    </label>
                  );
                })}
              </div>

              {/* Custom Expert */}
              <div className="pt-2 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Chuyên gia Tùy chỉnh (Tên & Học hàm)
                  </label>
                  <input
                    type="text"
                    value={customExpertName}
                    onChange={(e) => setCustomExpertName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="VD: Prof. Dr. John Doe"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">
                    Chuyên ngành / Lĩnh vực hẹp
                  </label>
                  <input
                    type="text"
                    value={customExpertField}
                    onChange={(e) => setCustomExpertField(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="VD: Chuyên gia Chuyển đổi Xanh & Năng lượng"
                  />
                </div>
              </div>
            </div>

            {/* Module 2: Round 2 Synthesis & Tension */}
            {synthesisAndTension && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-3">
                <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  Vòng 2 — Điểm giao thoa & Xung đột Quan điểm (Synthesis & Tension)
                </h3>
                <p className="text-xs text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800 leading-relaxed font-serif">
                  {synthesisAndTension}
                </p>
              </div>
            )}

            {/* Module 1 & 3: Round 1 Independent Evaluation & Decision Packaging */}
            <div className="space-y-6">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                Vòng 1 — Đánh giá Độc lập theo Chuyên ngành & Sàng lọc Dữ liệu sang Lớp 3
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {experts.map((exp, idx) => {
                  const keyQ1 = `${idx}_q0`;
                  const currentDecision = expertDecisions[keyQ1] || { decision: 'main', rebuttal: '' };

                  return (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-center space-x-3 mb-4">
                          <div className="w-12 h-12 rounded-xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-300 font-bold flex items-center justify-center text-xs">
                            {exp.avatar || 'EXP'}
                          </div>
                          <div>
                            <h3 className="font-bold text-white text-sm">{exp.expertName}</h3>
                            <p className="text-xs text-indigo-400">{exp.role}</p>
                          </div>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800">
                            <span className="font-semibold text-slate-300 block mb-1">Nhận xét chuyên môn:</span>
                            <p className="text-slate-400 leading-relaxed">{exp.feedback}</p>
                          </div>

                          <div>
                            <span className="font-semibold text-amber-400 block mb-1">Câu hỏi thách thức lỗ hổng:</span>
                            <ul className="list-disc pl-4 space-y-1 text-slate-300">
                              {exp.questions?.map((q, qIdx) => (
                                <li key={qIdx}>{q}</li>
                              ))}
                            </ul>
                          </div>

                          <div>
                            <span className="font-semibold text-emerald-400 block mb-1">Gợi ý mở rộng góc nhìn:</span>
                            <ul className="list-disc pl-4 space-y-1 text-slate-300">
                              {exp.suggestions?.map((s, sIdx) => (
                                <li key={sIdx}>{s}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>

                      {/* Packaging controls & Rebuttal */}
                      <div className="pt-4 border-t border-slate-800 space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                            Trạng thái Quyết định:
                          </label>
                          <select
                            value={currentDecision.decision}
                            onChange={(e) => setExpertDecisions({
                              ...expertDecisions,
                              [keyQ1]: { ...currentDecision, decision: e.target.value as any }
                            })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-indigo-200 focus:outline-none focus:border-indigo-500 font-medium"
                          >
                            <option value="main">✓ Tích hợp làm Luận điểm chính</option>
                            <option value="theory">⚡ Tích hợp làm Khung lý thuyết</option>
                            <option value="skip">✕ Bỏ qua</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                            Phản hồi của Tác giả (Rebuttal):
                          </label>
                          <input
                            type="text"
                            value={currentDecision.rebuttal}
                            onChange={(e) => setExpertDecisions({
                              ...expertDecisions,
                              [keyQ1]: { ...currentDecision, rebuttal: e.target.value }
                            })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                            placeholder="Nhập hướng trả lời bảo vệ..."
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* LAYER 3 */}
        {!loading && activeLayer === 3 && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Lớp 3 — Xây dựng Đề cương Chi tiết & Phương pháp luận</h2>
                <p className="text-xs text-slate-400">Lựa chọn phương pháp, ma trận thiết kế nghiên cứu và cấu trúc đề cương 10.000 – 15.000 từ</p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleRunLayer3}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition"
                >
                  <FileText className="w-4 h-4" />
                  <span>Tạo Đề Cương 10k-15k Từ theo Phương Pháp</span>
                </button>
                <button
                  onClick={() => setActiveLayer(4)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-xl shadow-lg flex items-center space-x-2 transition"
                >
                  <span>Chuyển sang Viết Nội dung (Lớp 4)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Module 1: Methodology Selector */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-400" />
                1. Bộ chọn Phương pháp luận Cốt lõi (Methodology Selector)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    id: 'qualitative',
                    title: 'Nghiên cứu Định tính (Qualitative)',
                    desc: 'Phân tích thể chế, chính sách, lịch sử so sánh hoặc nghiên cứu trường hợp điển hình.'
                  },
                  {
                    id: 'quantitative',
                    title: 'Nghiên cứu Định lượng (Quantitative)',
                    desc: 'Kiểm định giả thuyết, đo lường tác động bằng dữ liệu bảng, chuỗi thời gian hoặc khảo sát.'
                  },
                  {
                    id: 'mixed',
                    title: 'Nghiên cứu Hỗn hợp (Mixed-Methods)',
                    desc: 'Kết hợp đo lường thống kê/kinh tế lượng và phân tích sâu bối cảnh chính sách.'
                  }
                ].map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setMethodology(item.id as any);
                      setSelectedTechniques(TECHNIQUES_MAP[item.id as keyof typeof TECHNIQUES_MAP].slice(0, 2));
                    }}
                    className={`p-5 rounded-xl border cursor-pointer transition-all ${
                      methodology === item.id
                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/10'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-sm text-indigo-200">{item.title}</span>
                      <input
                        type="radio"
                        checked={methodology === item.id}
                        onChange={() => {}}
                        className="text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Module 2: Smart Method Recommender */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                2. Mô-đun AI Đề xuất Phương pháp Chuyên sâu & Kỹ thuật
              </h3>
              <p className="text-xs text-slate-400">Chọn các kỹ thuật cụ thể áp dụng cho đề tài của bạn:</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TECHNIQUES_MAP[methodology].map((tech, idx) => {
                  const isChecked = selectedTechniques.includes(tech);
                  return (
                    <label
                      key={idx}
                      className={`p-3.5 rounded-xl border flex items-start space-x-3 cursor-pointer transition ${
                        isChecked
                          ? 'bg-slate-950 border-indigo-500/50 text-white'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:bg-slate-800/30'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedTechniques([...selectedTechniques, tech]);
                          } else {
                            setSelectedTechniques(selectedTechniques.filter(t => t !== tech));
                          }
                        }}
                        className="mt-0.5 rounded border-slate-700 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-xs leading-relaxed font-medium">{tech}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Module 3: Research Design Matrix */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FileCheck className="w-4 h-4 text-indigo-400" />
                3. Bảng Ma trận Thiết kế Nghiên cứu (Research Design Matrix)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Nguồn dữ liệu dự kiến
                  </label>
                  <input
                    type="text"
                    value={dataSource}
                    onChange={(e) => setDataSource(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="VD: Dữ liệu vĩ mô World Bank + Khảo sát 500 doanh nghiệp..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    Biến số / Khái niệm trung tâm
                  </label>
                  <input
                    type="text"
                    value={coreVariables}
                    onChange={(e) => setCoreVariables(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    placeholder="VD: Chuyển đổi số, Hiệu quả tài chính công..."
                  />
                </div>
              </div>
            </div>

            {/* Module 4: Generated Outline Display */}
            {outline && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
                <div className="flex items-center justify-between bg-slate-950 p-4 rounded-xl border border-slate-800">
                  <div>
                    <span className="text-xs text-slate-400 block">Tổng định mức mục tiêu (Ép chuẩn cấu trúc)</span>
                    <span className="text-lg font-bold text-indigo-300">{outline.totalWordTarget || 12500} từ</span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-400 block">Số chương cấu trúc</span>
                    <span className="text-lg font-bold text-emerald-400">{outline.chapters.length} Chương</span>
                  </div>
                </div>

                <div className="space-y-6">
                  {outline.chapters.map((ch, chIdx) => (
                    <div key={chIdx} className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
                      <h3 className="text-md font-bold text-white flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center text-xs border border-indigo-500/30">
                          {ch.chapterNumber}
                        </span>
                        {ch.chapterTitle}
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-9">
                        {ch.sections.map((sec, sIdx) => (
                          <div key={sIdx} className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <span className="font-semibold text-sm text-indigo-200">{sec.title}</span>
                                <span className="text-xs px-2 py-0.5 bg-slate-800 text-slate-300 rounded-full">
                                  ~{sec.wordTarget} từ
                                </span>
                              </div>
                              <p className="text-xs text-slate-400">{sec.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* LAYER 4 */}
        {!loading && activeLayer === 4 && outline && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Sidebar Sections */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-4 lg:col-span-1 max-h-[750px] overflow-y-auto">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <PenTool className="w-4 h-4 text-indigo-400" />
                  Danh mục Tiểu mục
                </h3>
                <button
                  onClick={handleBatchWrite}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-lg flex items-center space-x-1 shadow-md shadow-indigo-600/30 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Viết tự động tất cả</span>
                </button>
              </div>

              <div className="space-y-4">
                {outline.chapters.map((ch, cIdx) => (
                  <div key={cIdx} className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">{ch.chapterTitle}</h4>
                    <div className="space-y-1.5">
                      {ch.sections.map((sec) => {
                        const isSelected = selectedSectionId === sec.id;
                        const hasContent = Boolean(sectionContents[sec.id]);
                        return (
                          <button
                            key={sec.id}
                            onClick={() => setSelectedSectionId(sec.id)}
                            className={`w-full text-left p-3 rounded-xl text-xs flex items-center justify-between transition ${
                              isSelected
                                ? 'bg-indigo-600 text-white font-medium shadow-md shadow-indigo-600/30'
                                : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800/60'
                            }`}
                          >
                            <span className="truncate pr-2">{sec.title}</span>
                            {hasContent && <CheckCircle2 className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-emerald-400'}`} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Content Editor / Writer */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl lg:col-span-2 flex flex-col justify-between">
              {(() => {
                let currentSec: Section | null = null;
                for (const ch of outline.chapters) {
                  const found = ch.sections.find(s => s.id === selectedSectionId);
                  if (found) { currentSec = found; break; }
                }

                if (!currentSec) return <div>Chọn một tiểu mục để viết.</div>;

                return (
                  <div className="space-y-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                      <div>
                        <h3 className="text-md font-bold text-white">{currentSec.title}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">Định mức mục tiêu: ~{currentSec.wordTarget} từ</p>
                      </div>
                      <button
                        onClick={() => handleWriteSection(currentSec!)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl flex items-center space-x-2 shadow-lg shadow-indigo-600/30 transition"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>AI Viết / Viết Lại Tiểu Mục Này</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                        Ghi chú & Dữ liệu cục bộ riêng cho tiểu mục này (Tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={sectionNotes[currentSec.id] || ''}
                        onChange={(e) => setSectionNotes({ ...sectionNotes, [currentSec!.id]: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                        placeholder="VD: Dữ liệu khảo sát quý 3 tăng 15%, trích dẫn báo cáo Bộ KH&ĐT..."
                      />
                    </div>

                    <div className="flex-1 flex flex-col">
                      <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                        Nội dung chi tiết (Markdown)
                      </label>
                      <textarea
                        rows={16}
                        value={sectionContents[currentSec.id] || ''}
                        onChange={(e) => setSectionContents({ ...sectionContents, [currentSec!.id]: e.target.value })}
                        className="w-full flex-1 bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm text-slate-100 font-mono focus:outline-none focus:border-indigo-500 leading-relaxed"
                        placeholder="Bấm 'AI Viết Tiểu Mục Này' để hệ thống tự động sinh nội dung học thuật chuẩn mực..."
                      />
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                      <span className="text-xs text-slate-400">
                        Số từ hiện tại: {sectionContents[currentSec.id] ? sectionContents[currentSec.id].split(/\s+/).length : 0} từ
                      </span>
                      <button
                        onClick={() => setActiveLayer(5)}
                        className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-xl flex items-center space-x-2 transition"
                      >
                        <span>Chuyển sang Thẩm định (Lớp 5)</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* LAYER 5 */}
        {!loading && activeLayer === 5 && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Lớp 5 — Hội đồng Thẩm định Bản thảo</h2>
                <p className="text-xs text-slate-400">Chấm điểm học thuật trên 3 tiêu chí: Logic, Độ tin cậy dữ liệu, Tính mới & Hàm ý chính sách</p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleRunLayer5}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition"
                >
                  <Award className="w-4 h-4" />
                  <span>Yêu cầu Thẩm định / Chấm điểm</span>
                </button>
                <button
                  onClick={handleRunLayer6Revise}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-xl shadow-lg flex items-center space-x-2 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>AI Tự động Hiệu chỉnh (Lớp 6)</span>
                </button>
              </div>
            </div>

            {evaluation && (
              <div className="space-y-6">
                {/* Scores Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {[
                    { title: 'Điểm Logic', score: evaluation.scores.logic },
                    { title: 'Độ tin cậy dữ liệu', score: evaluation.scores.dataReliability },
                    { title: 'Tính mới & Chính sách', score: evaluation.scores.noveltyAndPolicy },
                    { title: 'Tổng điểm học thuật', score: evaluation.scores.overall },
                  ].map((sc, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-center shadow-xl">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-2">{sc.title}</span>
                      <span className="text-3xl font-extrabold text-indigo-400">{sc.score}</span>
                      <span className="text-xs text-slate-500"> / 10</span>
                    </div>
                  ))}
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="font-bold text-sm text-white">Nhận xét tổng quan của Hội đồng</h3>
                  <p className="text-sm text-slate-300 leading-relaxed bg-slate-950 p-4 rounded-xl border border-slate-800">
                    {evaluation.evaluationSummary}
                  </p>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="font-bold text-sm text-white">Đánh giá chi tiết từng chương</h3>
                  <div className="space-y-4">
                    {evaluation.chapterCritiques?.map((crit, idx) => (
                      <div key={idx} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-2">
                        <h4 className="font-semibold text-indigo-300 text-sm">{crit.chapter}</h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                          <div><span className="text-emerald-400 font-semibold">Điểm mạnh:</span> {crit.strengths}</div>
                          <div><span className="text-amber-400 font-semibold">Điểm yếu:</span> {crit.weaknesses}</div>
                          <div><span className="text-indigo-400 font-semibold">Gợi ý sửa:</span> {crit.recommendations}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                  <h3 className="font-bold text-sm text-white">Phương án Tự động Hiệu chỉnh</h3>
                  <p className="text-xs text-slate-300 bg-slate-950 p-4 rounded-xl border border-slate-800 leading-relaxed">
                    {evaluation.autoCorrectionSuggestion}
                  </p>
                  <div className="flex justify-end pt-2">
                    <button
                      onClick={handleRunLayer6Revise}
                      className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Thực hiện AI Tự động Hiệu chỉnh Toàn Văn</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LAYER 6 */}
        {!loading && activeLayer === 6 && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">Lớp 6 — Hoàn thiện & Xuất Bản Thảo</h2>
                <p className="text-xs text-slate-400">Xem trước bản thảo hoàn chỉnh, thống kê số trang A4 và tải xuống Word / Xuất PDF</p>
              </div>
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleDownloadWord}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium rounded-xl shadow-lg shadow-indigo-600/30 flex items-center space-x-2 text-xs transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải xuống Word (.doc)</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-medium rounded-xl border border-slate-700 flex items-center space-x-2 text-xs transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>In / Xuất PDF chuẩn A4</span>
                </button>
              </div>
            </div>

            {/* Statistics Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-center shadow-xl">
                <span className="text-xs text-slate-400 block mb-1">Tổng số từ hoàn thành</span>
                <span className="text-2xl font-bold text-indigo-400">{totalWordsWritten} từ</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-center shadow-xl">
                <span className="text-xs text-slate-400 block mb-1">Số trang A4 ước tính (~350 từ/trang)</span>
                <span className="text-2xl font-bold text-emerald-400">~{estimatedPages} trang</span>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-center shadow-xl">
                <span className="text-xs text-slate-400 block mb-1">Tiến độ định mức</span>
                <span className="text-2xl font-bold text-amber-400">{Math.round((totalWordsWritten / totalWordsTarget) * 100)}%</span>
              </div>
            </div>

            {/* Preview Manuscript */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl space-y-6">
              <div className="border-b border-slate-800 pb-4 flex items-center justify-between">
                <h3 className="font-bold text-sm text-white flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-indigo-400" />
                  Bản thảo Hoàn chỉnh (Manuscript Preview)
                </h3>
                <span className="text-xs px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg">
                  Chuẩn Scopus / ISI
                </span>
              </div>

              <div className="bg-slate-950 p-8 rounded-xl border border-slate-800 font-serif text-slate-200 leading-relaxed space-y-6 max-h-[800px] overflow-y-auto">
                <div className="text-center pb-6 border-b border-slate-800 space-y-2">
                  <h1 className="text-2xl font-bold text-white uppercase">{topic}</h1>
                  <p className="text-xs text-slate-400">Mục tiêu: {objectives}</p>
                  <p className="text-xs text-slate-500">Phạm vi: {scope}</p>
                </div>

                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-indigo-300">Tổng quan tình hình nghiên cứu</h2>
                  <div className="whitespace-pre-line text-sm text-slate-300">{literatureReview}</div>
                </div>

                {outline?.chapters.map((ch, idx) => (
                  <div key={idx} className="space-y-4 pt-6 border-t border-slate-800">
                    <h2 className="text-xl font-bold text-white">{ch.chapterTitle}</h2>
                    {ch.sections.map((sec, sIdx) => (
                      <div key={sIdx} className="space-y-2 pt-2">
                        <h3 className="text-md font-semibold text-indigo-200">{sec.title}</h3>
                        <div className="whitespace-pre-line text-sm text-slate-300 leading-relaxed">
                          {sectionContents[sec.id] || '[Chưa có nội dung cho tiểu mục này]'}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-4 px-6 text-center text-xs text-slate-500">
        AI Research Studio — Hệ Thống Nghiên Cứu Khoa Học 6 Lớp Chuẩn Học Thuật © 2026
      </footer>

      {/* API Key Pool Manager Modal */}
      {showApiKeyModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-indigo-400" />
                Quản lý Kho Khóa API (API Key Pool)
              </h3>
              <button 
                onClick={() => setShowApiKeyModal(false)}
                className="text-slate-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Để thực hiện các chuyên đề nghiên cứu lớn từ 10.000 - 15.000 từ mà không bị giới hạn tần suất (Rate Limit / RESOURCE_EXHAUSTED / 429), bạn có thể nhập nhiều API Key (lấy từ các tài khoản Google AI Studio khác nhau) cách nhau bằng dấu phẩy. Hệ thống sẽ tự động xoay vòng (Round-Robin) và chuyển đổi dự phòng khi một key bị quá tải.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Danh sách API Key (Phân cách bằng dấu phẩy `,`):
              </label>
              <textarea
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIzaSy..., AIzaSy..., AIzaSy..."
                rows={4}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
              />
            </div>
            <div className="flex justify-end space-x-3 pt-2">
              <button
                onClick={() => setShowApiKeyModal(false)}
                className="px-4 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium transition"
              >
                Hủy
              </button>
              <button
                onClick={saveApiKeyPool}
                className="px-5 py-2 text-xs bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-indigo-600/30 transition flex items-center space-x-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Lưu Kho Khóa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
