import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { Modal } from "bootstrap";

const API = "https://master-backend-18ik.onrender.com/api/schools";
const UPLOAD_API = "https://master-backend-18ik.onrender.com/api/upload";

const School = () => {
  const [schools, setSchools] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState({ 
    logo: false, 
    banner: false, 
    gallery: false 
  });
  const [uploadProgress, setUploadProgress] = useState({
    logo: 0,
    banner: 0,
    gallery: {}
  });

  const [form, setForm] = useState({
    schoolName: "",
    category: "",
    description: "",
    ourVision: "",
    ourMission: "",
    address1: "",
    address2: "",
    mobileNumber: "",
    whatsappNumber: "",
    emailId: "",
    youtubeUrl: "",
  });

  const [schoolLogo, setSchoolLogo] = useState(null);
  const [bannerImage, setBannerImage] = useState(null);
  const [images, setImages] = useState([]);

  const modalRef = useRef(null);
  const abortControllerRef = useRef(null);

  // init modal
  useEffect(() => {
    const modalElement = document.getElementById("schoolModal");
    modalRef.current = new Modal(modalElement, {
      backdrop: "static",
      keyboard: false,
    });
  }, []);

  // ========= UPLOAD HELPERS =========
  const uploadFile = async (file, type = 'logo', index = 0) => {
    // Create new abort controller for this upload
    abortControllerRef.current = new AbortController();
    
    try {
      setUploading(prev => ({ ...prev, [type]: true }));
      
      const fd = new FormData();
      fd.append("file", file);

      console.log(`Uploading ${type}:`, file.name, `${(file.size / 1024 / 1024).toFixed(2)}MB`);
      
      const res = await axios.post(UPLOAD_API, fd, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        // SOLUTION 1: Increase timeout significantly
        timeout: 120000, // 2 minutes timeout
        // SOLUTION 2: Add upload progress tracking
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          
          if (type === 'gallery') {
            setUploadProgress(prev => ({
              ...prev,
              gallery: {
                ...prev.gallery,
                [index]: percentCompleted
              }
            }));
          } else {
            setUploadProgress(prev => ({
              ...prev,
              [type]: percentCompleted
            }));
          }
        },
        // SOLUTION 3: Add signal for abort/cancel
        signal: abortControllerRef.current.signal
      });

      console.log("Upload response:", res.data);

      // Reset progress on success
      if (type === 'gallery') {
        setUploadProgress(prev => ({
          ...prev,
          gallery: {
            ...prev.gallery,
            [index]: 100
          }
        }));
      } else {
        setUploadProgress(prev => ({
          ...prev,
          [type]: 100
        }));
      }

      // SOLUTION 4: Add delay to show completion
      await new Promise(resolve => setTimeout(resolve, 500));

      // Extract file URL from response
      let fileUrl = null;
      
      if (res.data && res.data.success) {
        // Check files array
        if (res.data.files && Array.isArray(res.data.files) && res.data.files.length > 0) {
          const fileData = res.data.files[0];
          
          // If fileData is a string
          if (typeof fileData === 'string') {
            fileUrl = fileData;
          }
          // If fileData is an object
          else if (typeof fileData === 'object') {
            // Try all possible property names
            const possibleProps = ['url', 'fileUrl', 'file', 'imageUrl', 'path', 'location', 'filename', 'originalname'];
            for (const prop of possibleProps) {
              if (fileData[prop]) {
                fileUrl = fileData[prop];
                break;
              }
            }
            
            // If still no URL and we have a filename, construct URL
            if (!fileUrl && fileData.filename) {
              fileUrl = `${UPLOAD_API.replace('/upload', '')}/uploads/${fileData.filename}`;
            }
          }
        }
        
        // Also check direct properties
        if (!fileUrl) {
          const directProps = ['url', 'fileUrl', 'file', 'imageUrl', 'path'];
          for (const prop of directProps) {
            if (res.data[prop]) {
              fileUrl = res.data[prop];
              break;
            }
          }
        }
      }

      // Fallback: Use whatever we got
      if (!fileUrl && res.data) {
        fileUrl = JSON.stringify(res.data);
      }

      if (!fileUrl) {
        throw new Error("Could not get file URL from response");
      }

      // Ensure URL is complete
      if (fileUrl && !fileUrl.startsWith('http')) {
        // Try to construct full URL
        const baseUrl = UPLOAD_API.replace('/api/upload', '');
        fileUrl = `${baseUrl}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`;
      }

      console.log("File uploaded successfully:", fileUrl);
      return fileUrl;
      
    } catch (error) {
      console.error("Upload error:", error);
      
      // Handle specific error types
      if (axios.isCancel(error)) {
        throw new Error("Upload cancelled");
      } else if (error.code === 'ECONNABORTED') {
        throw new Error("Upload timeout. The server is taking too long to respond.");
      } else if (error.message.includes('timeout')) {
        throw new Error("Upload timeout. Please try again with a smaller file or check your internet connection.");
      } else if (error.response) {
        // Server responded with error
        throw new Error(`Server error: ${error.response.status} - ${error.response.data?.message || 'Unknown error'}`);
      } else if (error.request) {
        // No response received
        throw new Error("No response from server. Please check your internet connection.");
      } else {
        throw new Error(`Upload failed: ${error.message}`);
      }
    } finally {
      setUploading(prev => ({ ...prev, [type]: false }));
      
      // Reset progress after delay
      setTimeout(() => {
        if (type === 'gallery') {
          setUploadProgress(prev => ({
            ...prev,
            gallery: {
              ...prev.gallery,
              [index]: 0
            }
          }));
        } else {
          setUploadProgress(prev => ({
            ...prev,
            [type]: 0
          }));
        }
      }, 1000);
    }
  };

  const uploadMultipleFiles = async (files) => {
    try {
      setUploading(prev => ({ ...prev, gallery: true }));
      const uploadPromises = [];

      for (let i = 0; i < files.length; i++) {
        uploadPromises.push(uploadFile(files[i], 'gallery', i));
      }

      const urls = await Promise.all(uploadPromises);
      return urls.filter((url) => url !== null);
    } catch (error) {
      alert("Some files failed to upload");
      throw error;
    } finally {
      setUploading(prev => ({ ...prev, gallery: false }));
    }
  };

  // Cancel upload function
  const cancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      alert("Upload cancelled");
    }
  };

  // ========= LOAD =========
  const getSchools = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/school`);
      setSchools(res.data.data);
    } catch (error) {
      console.error("Error fetching schools:", error);
      alert("Failed to load schools");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getSchools();
  }, []);

  // ========= OPEN ADD =========
  const openAdd = () => {
    setEditingId(null);

    setForm({
      schoolName: "",
      category: "",
      description: "",
      ourVision: "",
      ourMission: "",
      address1: "",
      address2: "",
      mobileNumber: "",
      whatsappNumber: "",
      emailId: "",
      youtubeUrl: "",
    });

    setSchoolLogo(null);
    setBannerImage(null);
    setImages([]);

    modalRef.current.show();
  };

  // ========= OPEN EDIT =========
  const startEdit = (s) => {
    setEditingId(s.id);

    setForm({
      schoolName: s.schoolName,
      category: s.category || "",
      description: s.description || "",
      ourVision: s.ourVision || "",
      ourMission: s.ourMission || "",
      address1: s.address1 || "",
      address2: s.address2 || "",
      mobileNumber: s.mobileNumber || "",
      whatsappNumber: s.whatsappNumber || "",
      emailId: s.emailId || "",
      youtubeUrl: s.youtubeUrl || "",
    });

    setSchoolLogo(s.schoolLogo || null);
    setBannerImage(s.bannerImage || null);
    setImages(s.images || []);

    modalRef.current.show();
  };

  // ========= HANDLE CHANGE =========
  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  // ========= SAVE / UPDATE =========
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);

      if (!form.schoolName.trim()) {
        alert("School name is required");
        return;
      }

      const payload = {
        ...form,
        schoolLogo: schoolLogo || "",
        bannerImage: bannerImage || "",
        images: images || [],
      };

      console.log("Submitting payload:", payload);

      if (editingId) {
        await axios.put(`${API}/school/${editingId}`, payload);
        alert("School updated successfully!");
      } else {
        await axios.post(`${API}/school`, payload);
        alert("School added successfully!");
      }

      modalRef.current.hide();
      getSchools();
    } catch (error) {
      console.error("Save error:", error);
      alert(`Save failed: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ========= DELETE =========
  const deleteSchool = async (id) => {
    if (!window.confirm("Are you sure you want to delete this school?")) return;

    try {
      setLoading(true);
      await axios.delete(`${API}/school/${id}`);
      getSchools();
      alert("School deleted successfully!");
    } catch (error) {
      console.error("Delete error:", error);
      alert("Failed to delete school");
    } finally {
      setLoading(false);
    }
  };

  // Handle file upload for logo
  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size (max 2MB for faster uploads)
    const maxSize = 2 * 1024 * 1024; // 2MB
    if (file.size > maxSize) {
      alert(`File too large! Maximum size is 2MB. Your file: ${(file.size / 1024 / 1024).toFixed(2)}MB\n\nTry compressing the image or using a smaller file.`);
      e.target.value = "";
      return;
    }

    // Compress image before upload (client-side)
    const compressedFile = await compressImage(file, 0.7); // 70% quality
    
    try {
      const url = await uploadFile(compressedFile, 'logo');
      setSchoolLogo(url);
    } catch (error) {
      e.target.value = "";
      alert(error.message);
    }
  };

  // Handle file upload for banner
  const handleBannerUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size (max 3MB)
    const maxSize = 3 * 1024 * 1024;
    if (file.size > maxSize) {
      alert(`File too large! Maximum size is 3MB. Your file: ${(file.size / 1024 / 1024).toFixed(2)}MB`);
      e.target.value = "";
      return;
    }

    const compressedFile = await compressImage(file, 0.6); // 60% quality for banners
    
    try {
      const url = await uploadFile(compressedFile, 'banner');
      setBannerImage(url);
    } catch (error) {
      e.target.value = "";
      alert(error.message);
    }
  };

  // Handle gallery images upload
  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // Validate total size (max 10MB total)
    const maxTotalSize = 10 * 1024 * 1024;
    const totalSize = files.reduce((acc, file) => acc + file.size, 0);
    if (totalSize > maxTotalSize) {
      alert(`Total file size too large! Maximum size is 10MB. Your files: ${(totalSize / 1024 / 1024).toFixed(2)}MB`);
      e.target.value = "";
      return;
    }

    // Limit number of files
    if (files.length > 5) {
      alert("Maximum 5 files allowed for faster upload");
      e.target.value = "";
      return;
    }

    // Compress all images
    const compressedFiles = await Promise.all(
      files.map(file => compressImage(file, 0.5)) // 50% quality for gallery
    );

    try {
      const urls = await uploadMultipleFiles(compressedFiles);
      setImages((prev) => [...prev, ...urls]);
      e.target.value = "";
    } catch (error) {
      e.target.value = "";
      alert(error.message);
    }
  };

  // Image compression function
  const compressImage = (file, quality = 0.7) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          // Calculate new dimensions (max 800px width)
          let width = img.width;
          let height = img.height;
          const maxWidth = 800;
          
          if (width > maxWidth) {
            height = (maxWidth / width) * height;
            width = maxWidth;
          }
          
          canvas.width = width;
          canvas.height = height;
          
          ctx.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              const compressedFile = new File([blob], file.name, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              });
              console.log(`Compressed: ${(file.size / 1024).toFixed(1)}KB → ${(compressedFile.size / 1024).toFixed(1)}KB`);
              resolve(compressedFile);
            },
            'image/jpeg',
            quality
          );
        };
        
        img.onerror = reject;
      };
      
      reader.onerror = reject;
    });
  };

  return (
    <div className="container mt-4">
      {/* HEADER */}
      <div className="d-flex justify-content-between mb-3 align-items-center">
        <h3>Schools Management</h3>
        <div>
          {loading && <span className="me-2 text-muted">Loading...</span>}
          <button
            className="btn btn-primary"
            onClick={openAdd}
            disabled={loading}
          >
            + Add School
          </button>
        </div>
      </div>

      {/* ========= TABLE ========= */}
      {loading && schools.length === 0 ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-bordered table-striped table-hover">
            <thead className="table-dark">
              <tr>
                <th>ID</th>
                <th>School</th>
                <th>Category</th>
                <th>Mobile</th>
                <th>Email</th>
                <th>Logo</th>
                <th>Banner</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {schools.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>{s.schoolName}</td>
                  <td>{s.category || "-"}</td>
                  <td>{s.mobileNumber || "-"}</td>
                  <td>{s.emailId || "-"}</td>

                  <td>
                    {s.schoolLogo ? (
                      <img
                        src={s.schoolLogo}
                        width={50}
                        height={50}
                        className="rounded"
                        alt="logo"
                        style={{objectFit: 'cover'}}
                      />
                    ) : (
                      <span className="text-muted">No logo</span>
                    )}
                  </td>

                  <td>
                    {s.bannerImage ? (
                      <img
                        src={s.bannerImage}
                        width={80}
                        height={50}
                        className="rounded"
                        alt="banner"
                        style={{objectFit: 'cover'}}
                      />
                    ) : (
                      <span className="text-muted">No banner</span>
                    )}
                  </td>

                  <td>
                    <button
                      className="btn btn-warning btn-sm me-2"
                      onClick={() => startEdit(s)}
                      disabled={loading}
                    >
                      Edit
                    </button>

                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => deleteSchool(s.id)}
                      disabled={loading}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ========= MODAL ========= */}
      <div
        className="modal fade"
        id="schoolModal"
        tabIndex="-1"
        aria-hidden="true"
      >
        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header bg-primary text-white">
              <h5 className="modal-title">
                {editingId ? "Edit School" : "Add School"}
              </h5>
              <button
                type="button"
                className="btn-close btn-close-white"
                data-bs-dismiss="modal"
                aria-label="Close"
                disabled={loading || uploading.logo || uploading.banner || uploading.gallery}
              ></button>
            </div>

            <div
              className="modal-body"
              style={{ maxHeight: "70vh", overflowY: "auto" }}
            >
              <form id="schoolForm" onSubmit={handleSubmit}>
                <div className="row">
                  {/* Basic Info */}
                  <div className="col-md-6 mb-3">
                    <label className="form-label">School Name *</label>
                    <input
                      className="form-control"
                      name="schoolName"
                      value={form.schoolName}
                      onChange={handleChange}
                      required
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label">Category</label>
                    <input
                      className="form-control"
                      name="category"
                      value={form.category}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="e.g., Primary School, High School"
                    />
                  </div>

                  <div className="col-md-12 mb-3">
                    <label className="form-label">Description</label>
                    <textarea
                      className="form-control"
                      name="description"
                      value={form.description}
                      onChange={handleChange}
                      rows="3"
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="Enter school description..."
                    />
                  </div>

                  {/* File Upload Section */}
                  <div className="col-md-6 mb-3">
                    <label className="form-label d-flex justify-content-between align-items-center">
                      <span>School Logo</span>
                      {uploading.logo && (
                        <span className="badge bg-warning">
                          <span className="spinner-border spinner-border-sm me-1"></span>
                          {uploadProgress.logo}%
                        </span>
                      )}
                    </label>
                    
                    <div className="upload-area border rounded p-3 text-center mb-2"
                         style={{ 
                           backgroundColor: '#f8f9fa', 
                           borderStyle: uploading.logo ? 'solid' : 'dashed',
                           borderColor: uploading.logo ? '#ffc107' : '#dee2e6'
                         }}>
                      <input
                        type="file"
                        className="d-none"
                        id="logoInput"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        disabled={uploading.logo || uploading.banner || uploading.gallery}
                      />
                      
                      {uploading.logo ? (
                        <div>
                          <div className="mb-2">
                            <div className="spinner-border text-warning" role="status">
                              <span className="visually-hidden">Uploading...</span>
                            </div>
                          </div>
                          <div className="fw-bold mb-2">Uploading Logo...</div>
                          <div className="progress" style={{height: '10px'}}>
                            <div 
                              className="progress-bar progress-bar-striped progress-bar-animated bg-warning" 
                              role="progressbar" 
                              style={{width: `${uploadProgress.logo}%`}}
                            ></div>
                          </div>
                          <div className="small mt-2">
                            {uploadProgress.logo}% complete
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger mt-2"
                            onClick={cancelUpload}
                          >
                            Cancel Upload
                          </button>
                        </div>
                      ) : (
                        <label htmlFor="logoInput" className="cursor-pointer mb-2 d-block">
                          <div className="mb-2">
                            <i className="bi bi-cloud-arrow-up fs-1 text-primary"></i>
                          </div>
                          <div className="fw-bold">Click to upload logo</div>
                          <div className="small text-muted">PNG, JPG up to 2MB</div>
                          <div className="small text-success mt-1">
                            {/* <i className="bi bi-info-circle"></i> Recommended: 200×200px */}
                          </div>
                          <div className="small text-danger mt-1">
                            <i className="bi bi-exclamation-triangle"></i> Images will be compressed for faster upload
                          </div>
                        </label>
                      )}
                    </div>
                    
                    {schoolLogo && !uploading.logo && (
                      <div className="mt-2 text-center">
                        <div className="fw-bold mb-2">Current Logo:</div>
                        <img
                          src={schoolLogo}
                          width={100}
                          height={100}
                          className="rounded border p-1"
                          alt="Logo preview"
                          style={{objectFit: 'cover'}}
                        />
                        <div className="mt-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setSchoolLogo(null)}
                          >
                            Remove Logo
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label d-flex justify-content-between align-items-center">
                      <span>Banner Image</span>
                      {uploading.banner && (
                        <span className="badge bg-warning">
                          <span className="spinner-border spinner-border-sm me-1"></span>
                          {uploadProgress.banner}%
                        </span>
                      )}
                    </label>
                    
                    <div className="upload-area border rounded p-3 text-center mb-2"
                         style={{ 
                           backgroundColor: '#f8f9fa', 
                           borderStyle: uploading.banner ? 'solid' : 'dashed',
                           borderColor: uploading.banner ? '#ffc107' : '#dee2e6'
                         }}>
                      <input
                        type="file"
                        className="d-none"
                        id="bannerInput"
                        accept="image/*"
                        onChange={handleBannerUpload}
                        disabled={uploading.logo || uploading.banner || uploading.gallery}
                      />
                      
                      {uploading.banner ? (
                        <div>
                          <div className="mb-2">
                            <div className="spinner-border text-warning" role="status">
                              <span className="visually-hidden">Uploading...</span>
                            </div>
                          </div>
                          <div className="fw-bold mb-2">Uploading Banner...</div>
                          <div className="progress" style={{height: '10px'}}>
                            <div 
                              className="progress-bar progress-bar-striped progress-bar-animated bg-warning" 
                              role="progressbar" 
                              style={{width: `${uploadProgress.banner}%`}}
                            ></div>
                          </div>
                          <div className="small mt-2">
                            {uploadProgress.banner}% complete
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger mt-2"
                            onClick={cancelUpload}
                          >
                            Cancel Upload
                          </button>
                        </div>
                      ) : (
                        <label htmlFor="bannerInput" className="cursor-pointer mb-2 d-block">
                          <div className="mb-2">
                            <i className="bi bi-image fs-1 text-primary"></i>
                          </div>
                          <div className="fw-bold">Click to upload banner</div>
                          <div className="small text-muted">PNG, JPG up to 3MB</div>
                          <div className="small text-success mt-1">
                            {/* <i className="bi bi-info-circle"></i> Recommended: 1200×400px */}
                          </div>
                          <div className="small text-danger mt-1">
                            <i className="bi bi-exclamation-triangle"></i> Images will be compressed
                          </div>
                        </label>
                      )}
                    </div>
                    
                    {bannerImage && !uploading.banner && (
                      <div className="mt-2 text-center">
                        <div className="fw-bold mb-2">Current Banner:</div>
                        <img
                          src={bannerImage}
                          width={150}
                          height={60}
                          className="rounded border p-1"
                          alt="Banner preview"
                          style={{objectFit: 'cover'}}
                        />
                        <div className="mt-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setBannerImage(null)}
                          >
                            Remove Banner
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="col-md-12 mb-3">
                    <label className="form-label d-flex justify-content-between align-items-center">
                      <span>Gallery Images</span>
                      {uploading.gallery && (
                        <span className="badge bg-warning">
                          <span className="spinner-border spinner-border-sm me-1"></span>
                          Uploading...
                        </span>
                      )}
                    </label>
                    
                    <div className="upload-area border rounded p-3 text-center mb-2"
                         style={{ 
                           backgroundColor: '#f8f9fa', 
                           borderStyle: uploading.gallery ? 'solid' : 'dashed',
                           borderColor: uploading.gallery ? '#ffc107' : '#dee2e6'
                         }}>
                      <input
                        type="file"
                        multiple
                        className="d-none"
                        id="galleryInput"
                        accept="image/*"
                        onChange={handleGalleryUpload}
                        disabled={uploading.logo || uploading.banner || uploading.gallery}
                      />
                      
                      {uploading.gallery ? (
                        <div>
                          <div className="mb-2">
                            <div className="spinner-border text-warning" role="status">
                              <span className="visually-hidden">Uploading...</span>
                            </div>
                          </div>
                          <div className="fw-bold mb-2">Uploading Gallery Images...</div>
                          <div className="small mb-2">
                            Please wait, this may take a while...
                          </div>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={cancelUpload}
                          >
                            Cancel All Uploads
                          </button>
                        </div>
                      ) : (
                        <label htmlFor="galleryInput" className="cursor-pointer mb-2 d-block">
                          <div className="mb-2">
                            <i className="bi bi-images fs-1 text-primary"></i>
                          </div>
                          <div className="fw-bold">Click to upload multiple images</div>
                          <div className="small text-muted">Max 5 images, 10MB total</div>
                          <div className="small text-danger mt-1">
                            <i className="bi bi-exclamation-triangle"></i> All images will be compressed
                          </div>
                        </label>
                      )}
                    </div>
                    
                    {images.length > 0 && !uploading.gallery && (
                      <div className="mt-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="mb-0">Gallery Images ({images.length})</h6>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => {
                              if (window.confirm("Remove all gallery images?")) {
                                setImages([]);
                              }
                            }}
                          >
                            Clear All
                          </button>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          {images.map((img, i) => (
                            <div key={i} className="position-relative">
                              <img
                                src={img}
                                width={80}
                                height={60}
                                className="rounded border p-1"
                                alt={`Gallery ${i + 1}`}
                                style={{objectFit: 'cover'}}
                              />
                              <button
                                type="button"
                                className="btn btn-sm btn-danger position-absolute top-0 end-0"
                                style={{
                                  transform: "translate(30%, -30%)",
                                  padding: "0.1rem 0.3rem",
                                }}
                                onClick={() => {
                                  const newImages = [...images];
                                  newImages.splice(i, 1);
                                  setImages(newImages);
                                }}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Rest of form fields */}
                  <div className="col-md-6 mb-3">
                    <label className="form-label">Our Vision</label>
                    <textarea
                      className="form-control"
                      name="ourVision"
                      value={form.ourVision}
                      onChange={handleChange}
                      rows="3"
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="Enter school vision..."
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label">Our Mission</label>
                    <textarea
                      className="form-control"
                      name="ourMission"
                      value={form.ourMission}
                      onChange={handleChange}
                      rows="3"
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="Enter school mission..."
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label">Address 1</label>
                    <input
                      className="form-control"
                      name="address1"
                      value={form.address1}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="Street address, P.O. Box"
                    />
                  </div>

                  <div className="col-md-6 mb-3">
                    <label className="form-label">Address 2</label>
                    <input
                      className="form-control"
                      name="address2"
                      value={form.address2}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="Apartment, suite, unit, building, floor"
                    />
                  </div>

                  <div className="col-md-4 mb-3">
                    <label className="form-label">Mobile Number</label>
                    <input
                      className="form-control"
                      name="mobileNumber"
                      value={form.mobileNumber}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="+91 1234567890"
                    />
                  </div>

                  <div className="col-md-4 mb-3">
                    <label className="form-label">Whatsapp Number</label>
                    <input
                      className="form-control"
                      name="whatsappNumber"
                      value={form.whatsappNumber}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="+91 1234567890"
                    />
                  </div>

                  <div className="col-md-4 mb-3">
                    <label className="form-label">Email ID</label>
                    <input
                      className="form-control"
                      type="email"
                      name="emailId"
                      value={form.emailId}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="school@example.com"
                    />
                  </div>

                  <div className="col-md-12 mb-3">
                    <label className="form-label">Youtube URL</label>
                    <input
                      className="form-control"
                      type="url"
                      name="youtubeUrl"
                      value={form.youtubeUrl}
                      onChange={handleChange}
                      disabled={uploading.logo || uploading.banner || uploading.gallery}
                      placeholder="https://youtube.com/channel/..."
                    />
                  </div>
                </div>
              </form>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                data-bs-dismiss="modal"
                disabled={loading || uploading.logo || uploading.banner || uploading.gallery}
              >
                Cancel
              </button>

              <button
                type="submit"
                form="schoolForm"
                className="btn btn-primary"
                disabled={loading || uploading.logo || uploading.banner || uploading.gallery}
              >
                {loading ? (
                  <>
                    <span
                      className="spinner-border spinner-border-sm me-2"
                      role="status"
                    ></span>
                    {editingId ? "Updating..." : "Saving..."}
                  </>
                ) : editingId ? (
                  "Update School"
                ) : (
                  "Save School"
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        .modal-dialog-scrollable .modal-body {
          overflow-y: auto;
        }
        
        .form-control:disabled, .btn:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
        
        .upload-area {
          transition: all 0.3s ease;
          min-height: 180px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        
        .upload-area:hover {
          background-color: #e9ecef !important;
          border-color: #0d6efd !important;
        }
        
        .cursor-pointer {
          cursor: pointer;
        }
        
        .badge.bg-warning {
          font-size: 0.8rem;
          padding: 0.25rem 0.5rem;
          color: #000;
        }
        
        .progress-bar-animated {
          animation: progress-bar-stripes 1s linear infinite;
        }
        
        @keyframes progress-bar-stripes {
          0% { background-position: 1rem 0; }
          100% { background-position: 0 0; }
        }
      `}</style>
    </div>
  );
};

export default School;