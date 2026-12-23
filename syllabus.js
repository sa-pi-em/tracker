/* Keep existing course IDs, chapter IDs and topic positions stable for saved checkmarks.
   The GATE papers share the GA syllabus, with separate progress for each paper. */
const generalAptitude = [
  { id:'ga-verbal', group:'General Aptitude', title:'Verbal aptitude', topics:[
    'English grammar and sentence structure (tenses, articles, parts of speech and agreement)',
    'Vocabulary and word usage, including idioms and phrases in context','Reading comprehension','Narrative sequencing of sentences'
  ]},
  { id:'ga-quant', group:'General Aptitude', title:'Quantitative aptitude', topics:[
    'Interpreting tables, bar graphs, pie charts, maps and 2D or 3D plots','Numerical computation and estimation',
    'Mensuration','Geometry','Elementary statistics','Probability','Ratios and percentages',
    'Powers, exponents and logarithms','Permutations and combinations','Numerical series'
  ]},
  { id:'ga-analytical', group:'General Aptitude', title:'Analytical aptitude', topics:[
    'Deduction and logical reasoning','Induction','Analogies','Numerical relations, reasoning and patterns'
  ]},
  { id:'ga-spatial', group:'General Aptitude', title:'Spatial aptitude', topics:[
    'Translation and transformation of 2D and 3D shapes','Rotation and scaling','Mirroring',
    'Grouping, assembly and disassembly of 2D and 3D shapes','Paper folding and cutting','Patterns in two and three dimensions'
  ]}
];

window.SYLLABI = {
  gate: {
    short: 'GATE EC', name: 'GATE 2027 · Electronics & Communication Engineering', subtitle: 'General Aptitude (15 marks), Engineering Mathematics (13) and electronics and communication (72)', sigil: 'EC', sourceFile:'EC_GATE2027_Syllabus.pdf', sourcePages:'Official EC syllabus · pages 1–2',
    groups: ['General Aptitude', 'Technical EC'],
    chapters: [
      ...generalAptitude,
      { id:'math', group:'Technical EC', title:'Engineering Mathematics', topics:[
        'Vector spaces and basis','Linear dependence and independence','Matrix algebra','Eigenvalues and eigenvectors','Rank of a matrix','Systems of linear equations: existence and uniqueness',
        'Mean value theorems','Theorems of integral calculus','Definite and improper integrals','Partial derivatives','Maxima and minima','Multiple integrals','Line, surface and volume integrals','Taylor series',
        'Linear differential equations','Euler–Cauchy equations','Nonhomogeneous differential equations','Variation of parameters','Complementary function and particular integral','Partial differential equations','Variable separable method','Initial and boundary value problems',
        'Vectors in plane and space','Vector operations','Gradient, divergence and curl','Gauss, Green and Stokes theorems',
        'Analytic functions','Cauchy integral theorem and formula','Sequences and series','Convergence tests','Taylor and Laurent series','Residue theorem',
        'Mean, median, mode and standard deviation','Combinatorial probability','Probability distributions: binomial, Poisson, exponential and normal','Joint and conditional probability','Correlation and regression analysis'
      ]},
      { id:'networks', group:'Technical EC', title:'Networks, Signals & Systems', topics:[
        'Node and mesh analysis','Superposition, Thevenin, Norton and reciprocity theorems','Sinusoidal steady state and phasors','Complex power and maximum power transfer','RL, RC and RLC circuit analysis in time and frequency domains','Network equations using Laplace transforms','Linear two-port network parameters','Wye–delta transformation',
        'LTI system definition and properties','Causality and stability','Impulse response and convolution','Poles, zeros and frequency response','Group delay and phase delay',
        'Continuous-time Fourier series and Fourier transform','Nyquist sampling theorem','Sampling and signal reconstruction','DTFT and DFT','Z-transform','FIR and IIR filter design'
      ]},
      { id:'devices', group:'Technical EC', title:'Electronic Devices', topics:[
        'Energy-band formation in solids','Intrinsic and extrinsic semiconductor energy bands','Equilibrium carrier concentration','Direct and indirect band-gap semiconductors','Diffusion current and drift current','Mobility and resistivity','Carrier generation and recombination','Poisson and continuity equations',
        'P–N junction','Zener diode','Bipolar junction transistor (BJT)','MOS capacitor','MOSFET','MOSFET scaling','LED','Photodiode','Solar cell'
      ]},
      { id:'analog', group:'Technical EC', title:'Analog Circuits', topics:[
        'Diode clippers','Diode clampers','Rectifiers','BJT amplifier biasing','MOSFET amplifier biasing','AC coupling and small-signal analysis','Amplifier frequency response','Current mirrors','Differential amplifiers',
        'Op-amp amplifiers and summers','Differentiator and integrator circuits','Active filters','Schmitt trigger','Oscillators','Dominant-pole (Miller) compensation','Phase margin'
      ]},
      { id:'digital', group:'Technical EC', title:'Digital Circuits', topics:[
        'Binary number representation','Integer and floating-point representation','Boolean algebra and function minimization','Karnaugh maps and Boolean identities','Logic gates and static CMOS implementations','Arithmetic circuits','Code converters','Multiplexers and decoders',
        'Latches and flip-flops','Counters and shift registers','Finite-state machines','Propagation delay, setup time and hold time','Critical path delay','Sample-and-hold circuits','Analog-to-digital converters (ADCs)','Digital-to-analog converters (DACs)','ROM, SRAM and DRAM',
        'Machine instructions and addressing modes','ALU, datapath and control unit','Instruction pipelining'
      ]},
      { id:'control', group:'Technical EC', title:'Control Systems', topics:[
        'Basic control-system components','Feedback principle','Transfer functions','Block-diagram representation','Signal-flow graphs','Transient and steady-state analysis of LTI systems','Frequency response','Routh–Hurwitz stability criterion','Nyquist stability criterion','Bode plots and root-locus plots','Compensators and PID controller','State-variable model and LTI state-equation solution'
      ]},
      { id:'communications', group:'Technical EC', title:'Communications', topics:[
        'Autocorrelation and power spectral density','White-noise properties','Filtering random signals through LTI systems','Amplitude modulation and demodulation','Angle modulation and demodulation','AM and FM spectra','Superheterodyne receivers','Entropy and source coding','Mutual information','Channel-capacity theorem',
        'PCM and DPCM','ASK, PSK, FSK and QAM','Bandwidth and inter-symbol interference','MAP and ML detection','Matched-filter receiver','SNR and BER','Error-correction fundamentals','Hamming codes and CRC'
      ]},
      { id:'electromagnetics', group:'Technical EC', title:'Electromagnetics', topics:[
        'Maxwell equations: differential and integral forms','Physical interpretation and boundary conditions','Wave equation and Poynting vector','Plane-wave reflection and refraction','Polarization','Phase and group velocity','Propagation through different media','Skin depth','Transmission-line equations and characteristic impedance','Impedance matching and transformation','S-parameters and Smith chart','Rectangular and circular waveguides','Light propagation in optical fibres','Dipole and monopole antennas','Linear antenna arrays'
      ]}
    ]
  },
  da: {
    short: 'GATE DA', name: 'GATE 2027 · Data Science & Artificial Intelligence', subtitle: 'General Aptitude (15 marks) and seven Data Science & AI sections (85 marks)', sigil: 'DA', sourceFile:'DA_GATE2027_Syllabus.pdf', sourcePages:'Official DA syllabus · sections 1–7',
    groups: ['Technical DA', 'General Aptitude'],
    chapters: [
      { id:'probability', group:'Technical DA', title:'Probability and Statistics', topics:[
        'Counting with permutations and combinations','Probability axioms','Sample spaces and events',
        'Independent events','Mutually exclusive events','Joint and marginal probabilities','Conditional probability',
        'Bayes’ theorem','Conditional expectation','Conditional variance','Mean, median and mode','Standard deviation',
        'Covariance and correlation','Random variables','Discrete variables and probability mass functions (PMFs)',
        'Discrete uniform distribution','Bernoulli distribution','Binomial distribution','Poisson distribution',
        'Continuous random variables and probability density functions (PDFs)','Continuous uniform distribution',
        'Exponential distribution','Normal distribution','Standard normal distribution and standardization',
        'Student’s t-distribution','Chi-squared distribution','Cumulative distribution functions (CDFs)',
        'Conditional probability density','Central limit theorem','Confidence intervals','Z-test','T-test','Chi-squared test'
      ]},
      { id:'linear-algebra', group:'Technical DA', title:'Linear Algebra', topics:[
        'Vector spaces and subspaces','Linear dependence and independence','Matrix operations and properties',
        'Projection matrices','Orthogonal matrices','Idempotent matrices','Partitioned matrices','Quadratic forms',
        'Solving systems of linear equations','Gaussian elimination','Eigenvalues and eigenvectors','Determinants',
        'Rank and nullity','Vector projections','LU factorization','Singular value decomposition (SVD)'
      ]},
      { id:'calculus', group:'Technical DA', title:'Calculus and Optimization', topics:[
        'Functions of one variable','Limits','Continuity','Differentiability','Taylor series',
        'Local and global maxima and minima','Single-variable optimization'
      ]},
      { id:'algorithms', group:'Technical DA', title:'Programming, Data Structures and Algorithms', topics:[
        'Python programming','Stacks','Queues','Linked lists','Trees','Hash tables','Linear search','Binary search',
        'Selection sort','Bubble sort','Insertion sort','Divide and conquer','Merge sort','Quicksort',
        'Graph theory fundamentals','Graph traversal (BFS and DFS)','Shortest path algorithms'
      ]},
      { id:'databases', group:'Technical DA', title:'Database Management and Warehousing', topics:[
        'Entity–relationship (ER) modelling','Relational data model','Relational algebra','Tuple relational calculus',
        'SQL queries','Integrity constraints','Database normalization and normal forms','File organization',
        'Indexing','Data types','Data transformations and normalization','Discretization','Sampling','Compression',
        'Multidimensional data warehouse schemas','Concept hierarchies','Classifying and computing warehouse measures'
      ]},
      { id:'ml', group:'Technical DA', title:'Machine Learning', topics:[
        'Supervised learning for regression and classification','Simple linear regression','Multiple linear regression',
        'Ridge regression','Logistic regression','K-nearest neighbours (KNN)','Naive Bayes classification',
        'Linear discriminant analysis (LDA)','Support vector machines (SVMs)','Decision trees','Bias–variance trade-off',
        'Leave-one-out cross-validation','K-fold cross-validation','Multilayer perceptrons','Feedforward neural networks',
        'Unsupervised learning and clustering','K-means clustering','K-medoids clustering',
        'Hierarchical clustering (top-down and bottom-up)','Single and multiple linkage methods',
        'Dimensionality reduction','Principal component analysis (PCA)'
      ]},
      { id:'ai', group:'Technical DA', title:'Artificial Intelligence', topics:[
        'Uninformed search','Informed search','Adversarial search','Propositional logic','Predicate logic',
        'Reasoning under uncertainty and representing conditional independence',
        'Variable elimination for exact inference','Sampling for approximate inference'
      ]},
      ...generalAptitude
    ]
  },
  ese: {
    short: 'UPSC ESE E&T', name: 'UPSC ESE Prelims 2027 · Electronics & Telecommunication', subtitle: 'Paper I covers General Studies and Engineering Aptitude (200 marks). Paper II covers Electronics and Telecommunication Engineering (300 marks)', sigil: 'E', sourceFile:'Notif-ESEP-2027-Engl-160926.pdf', sourcePages:'Official notification · Section III, pages 42 and 48–50',
    groups: ['Paper I · GS', 'Paper II · E&T'],
    chapters: [
      { id:'ese-general', group:'Paper I · GS', title:'General Studies & Engineering Aptitude', topics:[
        'Current issues of national and international importance: social development','Current issues: economic and industrial development','Engineering aptitude: logical reasoning','Engineering aptitude: analytical ability','Engineering mathematics','Numerical analysis','General principles of design','Engineering drawing','Importance of safety','Standards and quality practices in production','Standards and quality practices in construction, maintenance and services',
        'Energy conservation','Environmental pollution and degradation','Climate change','Environmental impact assessment','Basics of project management','Basics of material science and engineering','ICT tools and their engineering applications: networking','ICT tools: e-governance and technology-based education','Ethics and values in the engineering profession'
      ]},
      { id:'ese-basic-electronics', group:'Paper II · E&T', title:'Basic Electronics Engineering', topics:[
        'Semiconductor fundamentals','Diode fundamentals and characteristics','Transistor fundamentals and characteristics','Diodes for different uses','Bipolar junction transistors (BJTs)','JFETs and MOSFETs','Transistor amplifiers of different types','Oscillators and other electronic circuits','Integrated-circuit fundamentals','Bipolar, MOS and CMOS ICs','Linear ICs and op-amp linear applications','Op-amp nonlinear applications','Optical sources and detectors','Optoelectronics and its applications'
      ]},
      { id:'ese-basic-electrical', group:'Paper II · E&T', title:'Basic Electrical Engineering', topics:[
        'DC circuits: Ohm and Kirchhoff laws','Mesh and nodal analysis','Circuit theorems','Electromagnetism: Faraday and Lenz laws','Induced EMF and its uses','Single-phase AC circuits','Transformers and efficiency','DC machines: fundamentals','Induction machines: fundamentals','Synchronous machines: fundamentals','Hydroelectric, thermal and nuclear power sources','Wind and solar power sources','Batteries and their uses'
      ]},
      { id:'ese-materials', group:'Paper II · E&T', title:'Materials Science', topics:[
        'Electrical engineering materials','Crystal structures and defects','Ceramic structures, composites, processing and uses','Insulating laminates for electronics: structures, properties and uses','Magnetic-material fundamentals and classification','Ferrites and ferro-/paramagnetic materials and components','Nanomaterials: fundamentals and preparation','Nanomaterial purification and sintering','Nanoparticles and uses','Nano-optical, nano-magnetic and nano-electronic materials and uses','Superconductivity and uses'
      ]},
      { id:'ese-measurements', group:'Paper II · E&T', title:'Electronic Measurements & Instrumentation', topics:[
        'Measurement principles, accuracy, precision and standards','Analog and digital measurement systems','Measuring instruments for different applications','Static and dynamic characteristics of measurement systems','Measurement errors, statistical analysis and curve fitting','Measurement systems for non-electrical quantities','Telemetry fundamentals','Transducer types and displays','Data-acquisition system fundamentals'
      ]},
      { id:'ese-network', group:'Paper II · E&T', title:'Network Theory', topics:[
        'Network graphs and matrices','Wye–delta transformation','Linear constant-coefficient differential equations','Time-domain analysis of RLC circuits','Network equations using Laplace transforms','Frequency-domain analysis of RLC circuits','Two-port network parameters','Driving-point and transfer functions','State equations for networks','Steady-state sinusoidal analysis'
      ]},
      { id:'ese-analog-digital', group:'Paper II · E&T', title:'Analog & Digital Circuits', topics:[
        'Small-signal equivalent circuits of diodes, BJTs and FETs','Diode circuits for different uses','BJT and JFET amplifier biasing and stability','Single-stage and multistage amplifier analysis and design','Feedback and its uses','Active filters','Timers and multipliers','Wave-shaping circuits','A/D and D/A converters','Boolean algebra and uses','Logic gates and digital IC families','Combinational and sequential circuits','Multiplexers','Counters, registers and memories','Microprocessor basics, design and applications'
      ]},
      { id:'ese-communication', group:'Paper II · E&T', title:'Analog & Digital Communication Systems', topics:[
        'Random signals and noise','Probability theory and information theory','Analog versus digital communication and applications','AM and FM systems: theory, practice and standards','Transmitters and receivers','Signal-to-noise ratio comparison','Digital communication: sampling, quantizing and coding','PCM and DPCM','Audio/video multiplexing','ASK, FSK and PSK digital modulation','TDMA, FDMA and CDMA multiple access','Optical communication and fibre optics: theory, practice and standards'
      ]},
      { id:'ese-control', group:'Paper II · E&T', title:'Control Systems', topics:[
        'Classification of signals and systems','Applications of signal and system theory','System realization','Transforms and their applications','Signal-flow graphs','Routh–Hurwitz criterion','Root-locus plots','Nyquist and Bode plots','Open-loop and closed-loop feedback systems','Stability analysis','Steady-state, transient and frequency-response analysis','Control-system design','Compensators and lead/lag compensation','PID and industrial controllers'
      ]},
      { id:'ese-computer', group:'Paper II · E&T', title:'Computer Organization & Architecture', topics:[
        'Basic architecture, CPU and trends','I/O and memory organization','Peripheral devices','Hardware and software issues','Data representation and programming','Operating-system fundamentals, processes, characteristics and applications','Memory management and virtual memory','File systems, protection and security','Database types, characteristics and design','Transactions and concurrency control','Elements of programming languages and typical examples'
      ]},
      { id:'ese-em', group:'Paper II · E&T', title:'Electromagnetics', topics:[
        'Elements of vector calculus','Maxwell equations: basic concepts','Gauss and Stokes theorems','Wave propagation through different media','Transmission-line types, fundamentals and S-parameters','Smith chart','Impedance matching and transformation','Pulse excitation and applications','Waveguide fundamentals','Rectangular waveguides and modes','Cut-off frequency and dispersion','Dielectric waveguide types','Antenna radiation patterns','Monopole and dipole antennas','Antenna gain','Active and passive arrays: theory and uses'
      ]},
      { id:'ese-advanced-electronics', group:'Paper II · E&T', title:'Advanced Electronics Topics', topics:[
        'VLSI technology: processing, lithography, interconnects, packaging and testing','VLSI design principles','MUX-, ROM- and PLA-based design','Moore and Mealy circuit design','Pipeline concepts and functions','Design for testability and examples','DSP: discrete-time signals and systems, uses','FIR and IIR digital-filter types and design','Speech, audio and radar signal-processing applications','Microprocessor and microcontroller fundamentals','Interrupts, DMA, instruction sets and interfacing','Controllers and uses','Embedded systems'
      ]},
      { id:'ese-advanced-communication', group:'Paper II · E&T', title:'Advanced Communication Topics', topics:[
        'Communication-network principles, practices, technologies and uses','OSI model and network security','Packet-multiplexed streams and scheduling','Cellular-network types and analysis','Cellular protocols: TCP/IP','Microwave and satellite communication: terrestrial and space LOS systems','Block schematics, link calculations and system design','Communication satellites: orbits, characteristics, systems and uses','Fibre-optic communication systems: block schematics','Fibre-optic link calculations and system design'
      ]}
    ]
  }
};

// A study guide, not a statement that the exams require equal depth. Use the
// original zero-based positions so the map always reads the same checkmarks.
window.COMMON_TOPICS = (() => {
  const areas = [];
  function topics(course, id, ...positions) {
    const chapter = window.SYLLABI[course].chapters.find(ch => ch.id === id);
    if (!positions.length) positions = chapter.topics.map((_, i) => i);
    return positions.map(index => ({
      course, chapter, index, key:course+':'+id+':'+index, title:chapter.topics[index]
    }));
  }
  const ec = topics.bind(null, 'gate');
  const da = topics.bind(null, 'da');
  const ese = (id, ...positions) => topics('ese', 'ese-'+id, ...positions);
  function add(title, note, ...sections) {
    const rows = sections.flat();
    areas.push({title, note, rows, courses:[...new Set(rows.map(row => row.course))]});
  }

  add('Probability and counting', 'Start with counting, joint and conditional probability. ESE groups probability with information theory in communications.',
    ec('math',33,35), da('probability',0,1,2,3,4,5,6), ese('communication',1));
  add('Statistics, correlation and regression', 'Use descriptive statistics and regression for curve fitting in ESE. DA also covers multiple regression.',
    ec('math',32,36), da('probability',10,11,12), da('ml',1,2), ese('measurements',4));
  add('Logical and analytical reasoning', 'Both GATE papers share these aptitude topics. ESE Paper I lists reasoning and analytical ability more broadly.',
    ec('ga-analytical'), da('ga-analytical'), ese('general',2,3));

  add('Vector spaces and linear dependence', 'Compare the EC focus on a basis with subspaces in DA.',
    ec('math',0,1), da('linear-algebra',0,1));
  add('Matrix algebra and rank', 'Review matrix operations and rank together. DA also lists nullity.',
    ec('math',2,4), da('linear-algebra',2,12));
  add('Eigenvalues and eigenvectors', '', ec('math',3), da('linear-algebra',10));
  add('Systems of linear equations', 'EC asks when solutions exist and are unique. DA also specifies Gaussian elimination.',
    ec('math',5), da('linear-algebra',8,9));
  add('Taylor series', '', ec('math',13), da('calculus',4));
  add('Maxima and minima', 'DA focuses on single-variable optimization.',
    ec('math',10), da('calculus',5,6));
  add('Probability distributions', '', ec('math',34), da('probability',17,18,21,22));
  for (const ch of generalAptitude) {
    if (ch.id !== 'ga-analytical') add(ch.title, '', ec(ch.id), da(ch.id));
  }

  add('Programming fundamentals', 'Use Python to practise the language concepts covered more generally in ESE.',
    da('algorithms',0), ese('computer',10));
  add('Database design', 'DA goes deeper into relational modelling, constraints and normalization.',
    da('databases',0,1,5,6), ese('computer',8));

  add('Vector calculus', 'Gauss and Stokes appear in both. EC also names Green’s theorem.',
    ec('math',24,25), ese('em',0,2));
  add('Linear differential equations', 'ESE applies constant-coefficient equations to networks.',
    ec('math',14), ese('network',2));
  add('Mesh and nodal analysis', '', ec('networks',0), ese('basic-electrical',1));
  add('Circuit theorems', 'EC names individual theorems and also covers complex power.',
    ec('networks',1,3), ese('basic-electrical',2));
  add('Sinusoidal steady state', '', ec('networks',2), ese('network',9));
  add('RLC circuits', 'ESE separates the time and frequency domains. EC also lists RL and RC circuits.',
    ec('networks',4), ese('network',3,5));
  add('Network equations with Laplace transforms', '', ec('networks',5), ese('network',4));
  add('Two-port networks', '', ec('networks',6), ese('network',6));
  add('Wye–delta transformation', '', ec('networks',7), ese('network',1));
  add('Signals and systems', 'Review LTI behaviour and response. ESE describes signal classification and applications in broader terms.',
    ec('networks',8,9,10,11), ese('control',0,1));
  add('Fourier and Z-transforms', 'ESE lists transforms and discrete-time signal processing broadly. EC specifies the individual transforms.',
    ec('networks',13,16,17), ese('control',3), ese('advanced-electronics',6));
  add('Sampling and reconstruction', 'ESE also covers quantizing and coding. EC explicitly lists Nyquist sampling.',
    ec('networks',14,15), ese('communication',6));
  add('FIR and IIR filters', '', ec('networks',18), ese('advanced-electronics',7));
  add('Semiconductor fundamentals', 'EC breaks semiconductor physics down into bands, carriers and transport equations.',
    ec('devices',0,1,2,3,4,5,6,7), ese('basic-electronics',0));
  add('Junctions and diodes', 'EC names the P–N junction and Zener diode. ESE covers diode characteristics and uses.',
    ec('devices',8,9), ese('basic-electronics',1,3));
  add('Bipolar junction transistors', '', ec('devices',10), ese('basic-electronics',4));
  add('Field-effect transistors', 'Both cover MOSFETs. ESE also lists JFETs.',
    ec('devices',12), ese('basic-electronics',5));
  add('Optoelectronics', 'EC lists individual devices. ESE covers sources, detectors and applications.',
    ec('devices',14,15,16), ese('basic-electronics',12,13));
  add('Diode circuits and wave shaping', 'Use clippers, clampers and rectifiers as examples of diode applications.',
    ec('analog',0,1,2), ese('analog-digital',1,7));
  add('Amplifiers and small-signal analysis', 'Compare the transistor types used for biasing. ESE also specifies multistage amplifiers.',
    ec('analog',3,4,5,6,8), ese('basic-electronics',6), ese('analog-digital',0,2,3));
  add('Op-amp applications', 'EC names circuits to practise for linear and nonlinear applications.',
    ec('analog',9,10,12), ese('basic-electronics',10,11));
  add('Active filters', '', ec('analog',11), ese('analog-digital',5));
  add('Oscillators', 'ESE groups oscillators with other electronic circuits.', ec('analog',13), ese('basic-electronics',7));
  add('Number representation', 'EC specifies binary and floating-point formats. ESE also includes programming.',
    ec('digital',0,1), ese('computer',4));
  add('Boolean algebra and logic gates', 'Compare EC minimization and static CMOS with digital IC families in ESE.',
    ec('digital',2,3,4), ese('analog-digital',9,10));
  add('Combinational and sequential logic', 'EC names building blocks. ESE groups them into circuit classes.',
    ec('digital',5,6,8), ese('analog-digital',11));
  add('Multiplexers', 'EC pairs multiplexers with decoders.', ec('digital',7), ese('analog-digital',12));
  add('Counters, registers and memory', 'EC distinguishes ROM, SRAM and DRAM. ESE also covers memory organization.',
    ec('digital',9,16), ese('analog-digital',13), ese('computer',1));
  add('Finite-state machines', 'Practise Moore and Mealy designs for ESE.', ec('digital',10), ese('advanced-electronics',3));
  add('ADC and DAC circuits', '', ec('digital',14,15), ese('analog-digital',8));
  add('CPU and instruction sets', 'EC details the datapath and addressing modes. ESE includes processor interfacing.',
    ec('digital',17,18), ese('computer',0), ese('advanced-electronics',10));
  add('Instruction pipelining', '', ec('digital',19), ese('advanced-electronics',4));
  add('Feedback systems', 'Apply feedback principles to open-loop and closed-loop systems and amplifiers.',
    ec('control',1), ese('control',8), ese('analog-digital',4));
  add('Transfer functions and state equations', 'ESE applies these concepts to networks. EC treats general LTI systems.',
    ec('control',2,11), ese('network',7,8));
  add('Signal-flow graphs', '', ec('control',4), ese('control',4));
  add('Transient, steady-state and frequency response', '', ec('control',5,6), ese('control',10));
  add('Routh–Hurwitz criterion', '', ec('control',7), ese('control',5));
  add('Nyquist, Bode and root-locus plots', 'Use the plots to study stability. EC explicitly names the Nyquist criterion.',
    ec('control',8,9), ese('control',6,7,9));
  add('Compensators and PID control', 'ESE also names lead/lag compensation and industrial controllers.',
    ec('control',10), ese('control',12,13));
  add('Random signals and noise', 'EC details noise properties, spectra and LTI filtering.',
    ec('communications',0,1,2), ese('communication',0));
  add('Analog modulation and receivers', 'Study AM and FM together. ESE adds transmitters and standards.',
    ec('communications',3,4,5,6), ese('communication',3,4));
  add('Information theory', 'ESE groups this with probability. EC names entropy, source coding, mutual information and channel capacity.',
    ec('communications',7,8,9), ese('communication',1));
  add('PCM and DPCM', '', ec('communications',10), ese('communication',7));
  add('Digital modulation', 'ASK, FSK and PSK are shared. EC also lists QAM.',
    ec('communications',11), ese('communication',9));
  add('Signal-to-noise ratio', 'EC also includes bit error rate.', ec('communications',15), ese('communication',5));
  add('Maxwell equations', 'EC specifies differential and integral forms and boundary conditions.',
    ec('electromagnetics',0,1), ese('em',1));
  add('Wave propagation', 'EC details plane waves and propagation effects. ESE names propagation through different media.',
    ec('electromagnetics',2,3,4,5,6,7), ese('em',3));
  add('Transmission lines', 'EC emphasizes equations and characteristic impedance. ESE also covers line types.',
    ec('electromagnetics',8), ese('em',4));
  add('Impedance matching', '', ec('electromagnetics',9), ese('em',6));
  add('Smith chart', 'EC pairs the Smith chart with S-parameters.', ec('electromagnetics',10), ese('em',5));
  add('Waveguides', 'Both cover rectangular waveguides. EC adds circular guides and ESE names modes and dispersion.',
    ec('electromagnetics',11), ese('em',8,9,10));
  add('Optical fibres', 'Start with propagation in fibres. ESE extends to optical systems and link design.',
    ec('electromagnetics',12), ese('communication',11), ese('advanced-communication',8,9));
  add('Dipole and monopole antennas', '', ec('electromagnetics',13), ese('em',13));
  add('Antenna arrays', 'EC specifies linear arrays. ESE distinguishes active and passive arrays.',
    ec('electromagnetics',14), ese('em',15));
  return areas;
})();
