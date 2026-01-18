import React, { useState, useRef, useEffect } from 'react';
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL, fetchFile } from '@ffmpeg/util';

function App() {
    const [loaded, setLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [videoFile, setVideoFile] = useState(null);
    const [isHovering, setIsHovering] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [downloadUrl, setDownloadUrl] = useState(null);
    const [message, setMessage] = useState('Initializing conversion engine...');
    const [error, setError] = useState(null);
    const ffmpegRef = useRef(new FFmpeg());
    const messageRef = useRef(null);

    const load = async () => {
        setIsLoading(true);
        const ffmpeg = ffmpegRef.current;

        // Log progress
        ffmpeg.on('progress', ({ progress, time }) => {
            // ffmpeg.wasm progress can be a bit weird, usually 0 to 1
            setProgress(Math.round(progress * 100));
        });

        ffmpeg.on('log', ({ message }) => {
            console.log(message);
        });

        try {
            await ffmpeg.load({
                coreURL: await toBlobURL('/ffmpeg-core.js', 'text/javascript'),
                wasmURL: await toBlobURL('/ffmpeg-core.wasm', 'application/wasm'),
            });
            setLoaded(true);
            setMessage('Ready to convert');
            setIsLoading(false);
        } catch (e) {
            console.error(e);
            setError('Failed to load FFmpeg. Please check your internet connection or browser compatibility.');
            setIsLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const handleDragOver = (e) => {
        e.preventDefault();
        setIsHovering(true);
    };

    const handleDragLeave = () => {
        setIsHovering(false);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsHovering(false);
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    };

    const handleFileSelect = (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    };

    const handleFile = (file) => {
        setError(null);
        if (!file.type.includes('video')) {
            setError('Please upload a video file (MP4, etc.)');
            return;
        }
        setVideoFile(file);
        setDownloadUrl(null);
        setProgress(0);
        setMessage('Ready not convert');
    };

    const convertToMp3 = async () => {
        if (!videoFile) return;

        setProcessing(true);
        setMessage('Transcoding functionality starting...');
        const ffmpeg = ffmpegRef.current;

        try {
            const inputName = 'input.mp4';
            const outputName = 'output.mp3';

            await ffmpeg.writeFile(inputName, await fetchFile(videoFile));

            setMessage('Extracting audio...');
            // Execute ffmpeg command to extract audio
            // -i: input
            // -vn: disable video
            // -acodec libmp3lame: use mp3 codec
            // -q:a 2: high quality VBR
            await ffmpeg.exec(['-i', inputName, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', outputName]);

            setMessage('Finalizing...');
            const data = await ffmpeg.readFile(outputName);

            const blob = new Blob([data.buffer], { type: 'audio/mp3' });
            const url = URL.createObjectURL(blob);
            setDownloadUrl(url);
            setMessage('Conversion complete!');
        } catch (e) {
            console.error(e);
            setError('An error occurred during conversion.');
        } finally {
            setProcessing(false);
        }
    };

    const formatFileSize = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    return (
        <div className="container">
            <div className="glass-card">
                <h1>SonicExtract</h1>
                <p className="subtitle">Extrahujte kvalitní MP3 z vašich videí. Rychle, bezpečně a lokálně.</p>

                {isLoading ? (
                    <div className="status-text">Načítání konverzního jádra...</div>
                ) : loaded ? (
                    <>
                        {!videoFile && (
                            <div
                                className={`upload-zone ${isHovering ? 'drag-active' : ''}`}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => document.getElementById('file-upload').click()}
                            >
                                <input
                                    type="file"
                                    id="file-upload"
                                    accept="video/*"
                                    style={{ display: 'none' }}
                                    onChange={handleFileSelect}
                                />
                                <div className="upload-icon">📁</div>
                                <div className="upload-text">Klikněte nebo přetáhněte video sem</div>
                            </div>
                        )}

                        {videoFile && !downloadUrl && (
                            <div className="process-area">
                                <div className="file-info">
                                    <div className="file-icon">🎬</div>
                                    <div className="file-details">
                                        <span className="file-name">{videoFile.name}</span>
                                        <span className="file-size">{formatFileSize(videoFile.size)}</span>
                                    </div>
                                    <button
                                        onClick={() => setVideoFile(null)}
                                        style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                                    >
                                        ✕
                                    </button>
                                </div>

                                {!processing ? (
                                    <button className="btn" onClick={convertToMp3}>
                                        🎵 Extrahovat Audio
                                    </button>
                                ) : (
                                    <div className="progress-container">
                                        <div className="progress-header">
                                            <span>Zpracování...</span>
                                        </div>
                                        <div className="progress-bar-bg">
                                            <div
                                                className="progress-bar-fill"
                                                style={{ width: `${Math.max(5, progress)}%` }} // Minimum 5% visible
                                            ></div>
                                        </div>
                                        <div className="status-text" style={{ fontSize: '0.9rem', marginTop: '0.5rem' }}>
                                            {message}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {downloadUrl && (
                            <div className="success-area">
                                <div className="check-icon">✓</div>
                                <h3>Hotovo!</h3>
                                <p style={{ opacity: 0.7, marginBottom: '2rem' }}>Vaše audio je připraveno ke stažení.</p>

                                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                                    <a href={downloadUrl} download={`audio-${videoFile.name.split('.')[0]}.mp3`} className="btn">
                                        ⬇ Stáhnout MP3
                                    </a>
                                    <button className="btn" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', boxShadow: 'none' }} onClick={() => { setVideoFile(null); setDownloadUrl(null); }}>
                                        Převést další
                                    </button>
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="error-msg">{error}</div>
                        )}
                    </>
                ) : (
                    <div className="error-msg">Failed to load FFmpeg resources.</div>
                )}
            </div>
        </div>
    );
}

export default App;
