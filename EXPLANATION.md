# Duplicate Listing Finder ko example se samjhein

## 1. Problem kya hai?

Ek customer lavender Auralis Buds 4 kharidna chahta hai. Dataset mein chaar sellers ne usi variant ko alag tarah likha hai. [Report](report.html) mein `L-001` search karke product expand karo.

| Listing | Seller | Price |
|---|---|---:|
| L-001 | Gupta Electronics | ₹1,859 |
| L-060 | StepUp Footwear | ₹1,979 |
| L-467 | Ankur Retail | ₹2,039 |
| L-202 | MegaDeals India | ₹2,149 |

L-060 mein “Earbudss” typo hai, L-467 mein “Auralisa” likha hai. L-001 ka colour details mein hai. Brand column, model aur colour check karne par chaaron ek group mein aate hain. Customer ab ₹290 ka price difference dekh sakta hai. Sabhi offers output mein rehte hain.

## 2. Solution kaise kaam karta hai?

Ek listing ko poora process karke dekho. L-008 ka original title hai “5G Smartphoen Nexa Note 11 - 8GB/256GB | Silver | Original | Sealed Pack”. L-389 ke title mein sirf product naam aur “Best Price” hai. Uske details mein “8GB/256GB; Silver” diya hai.

1. Title aur details ko jodte hain. Capital letters, punctuation aur promotional phrases ka difference hata dete hain.
2. Brand aur category CSV se lete hain. “Smartphoen” ko phone ki accepted spelling variation maante hain.
3. Model `note 11`, network `5G`, RAM `8GB`, storage `256GB` aur colour `silver` nikalte hain.
4. “Sealed Pack” quantity nahi batata. “Pack of 2” hota to quantity 2 hoti. Yahan quantity 1 hai. Renewed ya used mention nahi hai, isliye new assume karte hain.
5. In values ko mila kar product ki key banti hai. Same key par same group ID milti hai. Is group mein L-008, L-117, L-270, L-353, L-368 aur L-389 hain.

L-009 ka colour aur memory same hain, lekin model **Note 11 Pro** hai. “Pro” hata dene se do alag phones mix ho jaate. Isi tarah UK 8 aur UK 9 shoes, 9W aur 12W bulbs, aur P7 phone aur P7 case ko alag rakha hai.

## 3. Matching ke liye price, seller ya sirf text similarity kyun kaafi nahi hain?

Seller aur price ek hi product ke liye badal sakte hain. Do alag variants ka price bhi paas ho sakta hai. Zentro Z5 aur Z5s jaise naam mein ek letter ka difference bhi important hai. Isliye price report mein comparison ke liye hai. Matching ke liye model aur variant ke attributes use hote hain.

Training ke liye verified duplicate examples nahi mile. Is dataset mein category ke patterns clear hain. Rules se har match ka reason inspect kar sakte hain. Agar nayi listing mein size missing hai ya do conflicting colours likhe hain to usko alag ID dekar review mein bhejte hain. Nayi categories ke liye rules extend karne honge.

## 4. Counts ka actual meaning

- **170 products** ka matlab 170 unique group IDs hain. Ye matching rules ka estimate hai.
- **128 groups** mein kam se kam do listings hain. In groups mein total 458 listings hain.
- **42 groups** mein sirf ek listing hai. Total check karne par 458 + 42 = 500 milta hai.
- **330 additional offers** ka matlab 500 − 170 hai. Agar har group se ek representative dikhaoge to baaki 330 offers uske andar compare kar sakte ho.
- **698 duplicate pairs** ek alag count hai. Chaar listings wale group mein 4 × 3 ÷ 2 = 6 unique pairs bante hain. Sabhi groups ke pairs jodne par 698 milte hain.

## 5. Kitna bharosa kar sakte hain?

128 multi-listing groups mein se 102 mein matching attributes saaf agree karte hain. Baaki 26 multi-listing groups aur 3 single-listing groups ko review flag mila hai. Isliye [review.csv](review.csv) mein 29 rows hain.

**Colour ka decision.** Nexa ke “Midnight Black” aur “Black” ko same shade maana hai jab baaki attributes match karte hain. Is type ke decisions 25 groups aur 76 pairs ko affect karte hain. Agar har shade ka exact naam alag rakhein to 195 products milte hain. Is comparison ke liye `python3 main.py --literal-colours --out literal` chala sakte ho.

**Steel ka decision.** QuickBoil aur QuickBoil Steel ko alag model maana hai. 1.2L aur 1.8L ke liye dono taraf ke groups review mein hain. Manufacturer ka model code milne par pata chalega ki Steel actual edition hai ya seller ka extra description.

**Accuracy.** Ground truth mein har listing ka actual product ID chahiye. Woh CSV mein nahi diya gaya. Tests expected behaviour check karte hain. Unka pass hona future data par accuracy ki guarantee nahi deta.

## 6. Project kaise chalana aur dikhana hai?

Project folder ke terminal mein run karo.

```bash
python3 main.py
python3 -m unittest -v
```

Submission ke liye [groups.csv](groups.csv) mein sirf `id` aur `group_id` hain. Demo ke liye [report.html](report.html) browser mein kholo. Pehle L-001 ka price comparison dikhao, phir L-003 aur L-004 search karke new aur renewed ka difference samjhao. “Review queue” tab se ambiguous cases dikhao. [README](README.md) mein API aur production scaling ka six-point design note hai.
