# Website Update Guide

This guide shows you how to update different parts of your SaaS website.

## 🎨 Quick Updates

### 1. Change Brand Name
**File:** `index.html`
- Line 6: Update `<title>` tag
- Line 13: Change "SaaSify" in navigation
- Line 142: Update footer brand name
- Line 143: Update footer description

### 2. Change Colors
**File:** `styles.css`
- Lines 9-10: Update `--primary-color` and `--secondary-color`
- Example: Change `#6366f1` to `#3b82f6` for blue, or `#10b981` for green

### 3. Update Hero Section
**File:** `index.html`
- Line 36: Change hero badge text
- Line 37: Update main headline
- Line 38: Update subtitle/description
- Lines 40-41: Change button text
- Lines 45-51: Update statistics

### 4. Update Features
**File:** `index.html`
- Lines 76-120: Modify feature cards
- Change icons (emoji), titles, and descriptions
- Add/remove feature cards by copying the structure

### 5. Update Pricing
**File:** `index.html`
- Lines 130-220: Modify pricing cards
- Change prices in `data-monthly` and `data-annual` attributes
- Update feature lists for each plan
- Change plan names and descriptions

### 6. Update Testimonials
**File:** `index.html`
- Lines 223-260: Modify testimonial cards
- Change names, roles, companies, and quotes
- Add/remove testimonials

### 7. Update Contact Information
**File:** `index.html`
- Lines 280-285: Update email addresses and phone numbers

---

## 📝 Detailed Update Examples

### Example 1: Change Brand Name to "MyApp"

**In `index.html`:**
```html
<!-- Line 6 -->
<title>MyApp - Your All-in-One Business Solution</title>

<!-- Line 13 -->
<div class="nav-brand">MyApp</div>

<!-- Line 142 -->
<h4>MyApp</h4>
```

### Example 2: Change Colors to Blue Theme

**In `styles.css`:**
```css
:root {
    --primary-color: #3b82f6;    /* Blue */
    --secondary-color: #2563eb;  /* Darker Blue */
    /* ... rest stays the same */
}
```

### Example 3: Update Hero Title

**In `index.html` line 37:**
```html
<h1 class="hero-title">Your New Amazing Headline</h1>
```

### Example 4: Add a New Feature Card

**In `index.html`, add after line 120:**
```html
<div class="feature-card">
    <div class="feature-icon">🚀</div>
    <h3>Your New Feature</h3>
    <p>Description of your new feature goes here.</p>
</div>
```

### Example 5: Change Pricing

**In `index.html` line 150:**
```html
<span class="price-amount" data-monthly="49" data-annual="39">$49</span>
```

### Example 6: Update Statistics

**In `index.html` lines 45-51:**
```html
<div class="hero-stat">
    <strong>50,000+</strong>
    <span>Active Users</span>
</div>
```

**Also update in `script.js` line 55:**
```javascript
<div class="stat-number" data-target="50000">0</div>
```

---

## 🛠️ Advanced Updates

### Add a New Section

1. Create HTML structure in `index.html`
2. Add corresponding CSS in `styles.css`
3. Add JavaScript interactions in `script.js` if needed

### Change Fonts

**In `styles.css` line 20:**
```css
body {
    font-family: 'Your Font Name', sans-serif;
}
```

### Update Footer Links

**In `index.html` lines 290-330:**
- Modify the footer sections
- Add/remove links as needed

---

## 🎯 Common Customizations

### Make it Your Own:
1. **Product Name**: Replace "SaaSify" everywhere
2. **Colors**: Match your brand colors
3. **Content**: Update all text to match your product
4. **Pricing**: Set your actual prices
5. **Features**: List your real features
6. **Testimonials**: Add real customer reviews
7. **Contact Info**: Add your real contact details
8. **Logo**: Add your logo image (replace text brand)

### Add a Logo Image:

**In `index.html` line 13:**
```html
<div class="nav-brand">
    <img src="logo.png" alt="Your Brand" style="height: 40px;">
</div>
```

---

## 📱 Testing Your Changes

1. Save the file
2. Refresh your browser (http://localhost:8000)
3. Check mobile view by resizing browser window
4. Test all buttons and forms

---

## 💡 Tips

- Always backup files before making major changes
- Test on different screen sizes
- Keep colors consistent throughout
- Update all instances of brand name
- Make sure links work correctly
