// Main JavaScript file for the website

document.addEventListener('DOMContentLoaded', function() {
    console.log('ForstsGuard website loaded!');
    
    // Tab functionality for How It Works section
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    if (tabButtons.length > 0) {
        tabButtons.forEach(button => {
            button.addEventListener('click', () => {
                // Remove active class from all buttons and contents
                tabButtons.forEach(btn => btn.classList.remove('active'));
                tabContents.forEach(content => content.classList.remove('active'));
                
                // Add active class to clicked button
                button.classList.add('active');
                
                // Show corresponding content
                const tabId = button.getAttribute('data-tab');
                const activeContent = document.getElementById(`${tabId}-content`);
                if (activeContent) {
                    activeContent.classList.add('active');
                }
            });
        });
    }
    
    // Problem section slider functionality
    const sliderNavButtons = document.querySelectorAll('.slider-nav button');
    const problemImages = document.querySelectorAll('.problem-images img');
    
    if (sliderNavButtons.length > 0 && problemImages.length > 0) {
        let currentImageIndex = 0;
        
        // Function to update image display based on current index
        const updateImageDisplay = () => {
            problemImages.forEach((img, index) => {
                if (index === currentImageIndex) {
                    // Current image is clear and prominent
                    img.style.filter = 'none';
                    img.style.opacity = '1';
                    img.style.boxShadow = '0 10px 20px rgba(0,0,0,0.1)';
                } else {
                    // Other images are blurred and less prominent
                    img.style.filter = 'blur(2px) grayscale(50%)';
                    img.style.opacity = '0.7';
                    img.style.boxShadow = 'none';
                }
            });
        };
        
        // Previous button
        sliderNavButtons[0].addEventListener('click', () => {
            currentImageIndex = (currentImageIndex - 1 + problemImages.length) % problemImages.length;
            updateImageDisplay();
        });
        
        // Next button
        sliderNavButtons[1].addEventListener('click', () => {
            currentImageIndex = (currentImageIndex + 1) % problemImages.length;
            updateImageDisplay();
        });
    }
    
    // Language switcher functionality
    const langBtn = document.querySelector('.lang-btn');
    const langDropdown = document.querySelector('.lang-dropdown');
    
    if (langBtn && langDropdown) {
        // Toggle language dropdown when clicking the language button
        langBtn.addEventListener('click', () => {
            langDropdown.classList.toggle('show');
        });
        
        // Close dropdown when clicking outside
        document.addEventListener('click', (event) => {
            if (!langBtn.contains(event.target) && !langDropdown.contains(event.target)) {
                langDropdown.classList.remove('show');
            }
        });
        
        // Handle language selection
        const langOptions = document.querySelectorAll('.lang-option');
        langOptions.forEach(option => {
            option.addEventListener('click', () => {
                const selectedLang = option.getAttribute('data-lang');
                switchLanguage(selectedLang);
                langDropdown.classList.remove('show');
            });
        });
    }
    
    // Function to switch language
    function switchLanguage(lang) {
        // Get current page filename
        const currentPath = window.location.pathname;
        const filename = currentPath.split('/').pop();
        
        // Determine the base filename without language prefix
        let baseFilename = filename;
        if (filename.startsWith('fr_') || filename.startsWith('ar_')) {
            baseFilename = filename.substring(3);
        }
        
        // Construct new URL based on selected language
        let newFilename;
        if (lang === 'en') {
            newFilename = baseFilename;
        } else {
            newFilename = `${lang}_${baseFilename}`;
        }
        
        // Redirect to the appropriate language version
        const newPath = currentPath.replace(filename, newFilename);
        window.location.href = newPath;
    }
    
    // Add responsive design adjustments
    const handleResponsiveDesign = () => {
        const featuresGrid = document.querySelector('.features-grid');
        if (featuresGrid) {
            if (window.innerWidth < 768) {
                featuresGrid.style.gridTemplateColumns = '1fr';
            } else {
                featuresGrid.style.gridTemplateColumns = 'repeat(2, 1fr)';
            }
        }
    };
    
    // Initial call and event listener for resize
    handleResponsiveDesign();
    window.addEventListener('resize', handleResponsiveDesign);
});
