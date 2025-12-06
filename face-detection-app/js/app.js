
        let cv;
        let faceCascade;
        let stream;
        let isWebcamRunning = false;
        let currentMode = 'image';

        // Element references
        const imageInput = document.getElementById('imageInput');
        const canvasOutput = document.getElementById('canvasOutput');
        const statsPanel = document.getElementById('statsPanel');
        const faceCount = document.getElementById('faceCount');
        const processTime = document.getElementById('processTime');
        const imageSize = document.getElementById('imageSize');
        const downloadBtn = document.getElementById('downloadBtn');
        const startWebcamBtn = document.getElementById('startWebcamBtn');
        const stopWebcamBtn = document.getElementById('stopWebcamBtn');
        const imageControls = document.getElementById('imageControls');
        const webcamControls = document.getElementById('webcamControls');

        // Control values
        const scaleFactorInput = document.getElementById('scaleFactor');
        const minNeighborsInput = document.getElementById('minNeighbors');
        const minSizeInput = document.getElementById('minSize');
        const scaleFactorValue = document.getElementById('scaleFactorValue');
        const minNeighborsValue = document.getElementById('minNeighborsValue');
        const minSizeValue = document.getElementById('minSizeValue');

        // Mode buttons
        const imageModeBtn = document.getElementById('imageModeBtn');
        const webcamModeBtn = document.getElementById('webcamModeBtn');

        // Update control values
        scaleFactorInput.addEventListener('input', (e) => {
            scaleFactorValue.textContent = e.target.value;
        });

        minNeighborsInput.addEventListener('input', (e) => {
            minNeighborsValue.textContent = e.target.value;
        });

        minSizeInput.addEventListener('input', (e) => {
            minSizeValue.textContent = e.target.value;
        });

        // Mode switching
        imageModeBtn.addEventListener('click', () => switchMode('image'));
        webcamModeBtn.addEventListener('click', () => switchMode('webcam'));

        function switchMode(mode) {
            currentMode = mode;
            
            // Update button states
            imageModeBtn.classList.toggle('active', mode === 'image');
            webcamModeBtn.classList.toggle('active', mode === 'webcam');
            
            // Update controls visibility
            imageControls.classList.toggle('hidden', mode !== 'image');
            webcamControls.classList.toggle('hidden', mode !== 'webcam');
            
            // Stop webcam if switching away
            if (mode === 'image' && isWebcamRunning) {
                stopWebcam();
            }
        }

        function onOpenCvReady() {
            cv = window.cv;
            loadHaarCascade();
        }

        function loadHaarCascade() {
            const utils = new cv.Utils();
            const faceCascadeFile = 'haarcascade_frontalface_default.xml';
            const url = 'https://raw.githubusercontent.com/opencv/opencv/master/data/haarcascades/' + faceCascadeFile;

            utils.createFileFromUrl(faceCascadeFile, url, () => {
                faceCascade = new cv.CascadeClassifier();
                faceCascade.load(faceCascadeFile);
                console.log('✓ OpenCV.js dan Haar Cascade berhasil dimuat!');
            });
        }

        imageInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                const file = e.target.files[0];
                const reader = new FileReader();
                
                reader.onload = (event) => {
                    const img = new Image();
                    img.onload = () => {
                        detectFacesFromImage(img);
                    };
                    img.src = event.target.result;
                };
                
                reader.readAsDataURL(file);
            }
        });

        function detectFacesFromImage(img) {
            const startTime = performance.now();
            
            // Setup canvas
            canvasOutput.width = img.width;
            canvasOutput.height = img.height;
            const ctx = canvasOutput.getContext('2d');
            ctx.drawImage(img, 0, 0);
            
            // Convert to OpenCV format
            const src = cv.imread(canvasOutput);
            const gray = new cv.Mat();
            cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
            
            // Detect faces
            const faces = new cv.RectVector();
            const scaleFactor = parseFloat(scaleFactorInput.value);
            const minNeighbors = parseInt(minNeighborsInput.value);
            const minSizeVal = parseInt(minSizeInput.value);
            
            faceCascade.detectMultiScale(
                gray,
                faces,
                scaleFactor,
                minNeighbors,
                0,
                new cv.Size(minSizeVal, minSizeVal),
                new cv.Size(0, 0)
            );
            
            // Draw rectangles
            for (let i = 0; i < faces.size(); i++) {
                const face = faces.get(i);
                const point1 = new cv.Point(face.x, face.y);
                const point2 = new cv.Point(face.x + face.width, face.y + face.height);
                
                cv.rectangle(src, point1, point2, [0, 255, 0, 255], 3);
                
                // Add label
                const label = `Face ${i + 1}`;
                const fontFace = cv.FONT_HERSHEY_SIMPLEX;
                const fontScale = 0.8;
                const thickness = 2;
                const textSize = cv.getTextSize(label, fontFace, fontScale, thickness);
                
                // Background for text
                cv.rectangle(
                    src,
                    new cv.Point(face.x, face.y - textSize.height - 10),
                    new cv.Point(face.x + textSize.width + 10, face.y),
                    [0, 255, 0, 255],
                    -1
                );
                
                // Text
                cv.putText(
                    src,
                    label,
                    new cv.Point(face.x + 5, face.y - 5),
                    fontFace,
                    fontScale,
                    [0, 0, 0, 255],
                    thickness
                );
            }
            
            // Display result
            cv.imshow('canvasOutput', src);
            
            // Update stats
            const endTime = performance.now();
            const processingTime = (endTime - startTime).toFixed(2);
            
            faceCount.textContent = faces.size();
            processTime.textContent = `${processingTime} ms`;
            imageSize.textContent = `${img.width} x ${img.height}`;
            
            statsPanel.classList.remove('hidden');
            downloadBtn.disabled = false;
            
            // Cleanup
            src.delete();
            gray.delete();
            faces.delete();
        }

        startWebcamBtn.addEventListener('click', startWebcam);
        stopWebcamBtn.addEventListener('click', stopWebcam);

        async function startWebcam() {
            try {
                stream = await navigator.mediaDevices.getUserMedia({ 
                    video: { width: 640, height: 480 } 
                });
                
                const video = document.createElement('video');
                video.srcObject = stream;
                video.play();
                
                video.onloadedmetadata = () => {
                    canvasOutput.width = video.videoWidth;
                    canvasOutput.height = video.videoHeight;
                    isWebcamRunning = true;
                    
                    startWebcamBtn.classList.add('hidden');
                    stopWebcamBtn.classList.remove('hidden');
                    downloadBtn.disabled = true;
                    
                    processWebcamFrame(video);
                };
            } catch (err) {
                alert('Error mengakses webcam: ' + err.message);
            }
        }

        function processWebcamFrame(video) {
            if (!isWebcamRunning) return;
            
            const startTime = performance.now();
            
            const ctx = canvasOutput.getContext('2d');
            ctx.drawImage(video, 0, 0, canvasOutput.width, canvasOutput.height);
            
            const src = cv.imread(canvasOutput);
            const gray = new cv.Mat();
            cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
            
            const faces = new cv.RectVector();
            const scaleFactor = parseFloat(scaleFactorInput.value);
            const minNeighbors = parseInt(minNeighborsInput.value);
            const minSizeVal = parseInt(minSizeInput.value);
            
            faceCascade.detectMultiScale(
                gray,
                faces,
                scaleFactor,
                minNeighbors,
                0,
                new cv.Size(minSizeVal, minSizeVal),
                new cv.Size(0, 0)
            );
            
            for (let i = 0; i < faces.size(); i++) {
                const face = faces.get(i);
                const point1 = new cv.Point(face.x, face.y);
                const point2 = new cv.Point(face.x + face.width, face.y + face.height);
                
                cv.rectangle(src, point1, point2, [0, 255, 0, 255], 3);
                
                const label = `Face ${i + 1}`;
                cv.putText(
                    src,
                    label,
                    new cv.Point(face.x, face.y - 10),
                    cv.FONT_HERSHEY_SIMPLEX,
                    0.7,
                    [0, 255, 0, 255],
                    2
                );
            }
            
            cv.imshow('canvasOutput', src);
            
            const endTime = performance.now();
            const processingTime = (endTime - startTime).toFixed(2);
            
            faceCount.textContent = faces.size();
            processTime.textContent = `${processingTime} ms`;
            imageSize.textContent = `${video.videoWidth} x ${video.videoHeight}`;
            
            statsPanel.classList.remove('hidden');
            
            src.delete();
            gray.delete();
            faces.delete();
            
            requestAnimationFrame(() => processWebcamFrame(video));
        }

        function stopWebcam() {
            isWebcamRunning = false;
            
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
                stream = null;
            }
            
            startWebcamBtn.classList.remove('hidden');
            stopWebcamBtn.classList.add('hidden');
            
            const ctx = canvasOutput.getContext('2d');
            ctx.clearRect(0, 0, canvasOutput.width, canvasOutput.height);
            statsPanel.classList.add('hidden');
        }

        downloadBtn.addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = 'face-detection-result.png';
            link.href = canvasOutput.toDataURL();
            link.click();
        });