import Link from 'next/link';
export default function Rules() {
  return (
    <main className="narrow wide"><Link href="/" className="brand dark">SWIMVERSE</Link>
      <div className="card">
        <h1>Community rules and privacy</h1>
        <h2>Rules</h2>
        <ul><li>Be kind. No harassment, hate or sexual content.</li><li>Only post photos of people who agreed to it, and take extra care with photos that include children.</li><li>Do not share anyone’s home, pool schedule or location.</li><li>Do not push others into unsafe training.</li><li>SWIMVERSE is for people aged 18 and over in this version.</li></ul>
        <h2>Your data</h2>
        <ul><li>We store what you enter: account details, swims, posts, photos and messages. Passwords are stored only as salted hashes.</li><li>Photo location metadata is removed on upload.</li><li>Nothing publishes your live location. There is no location tracking.</li><li>Messages are not end-to-end encrypted: the site operator can access the database.</li><li>You can export your data or delete your account from Settings.</li></ul>
        <p className="muted">This is a plain-language summary for a test version, not a legal privacy policy.</p>
      </div>
    </main>
  );
}
