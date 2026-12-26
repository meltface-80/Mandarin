namespace Mandarin.Tests;

/// <summary>
/// The fake AccurateRip's checksums (Harness/FakeCd.cs) as AccurateRip's own definition has them (item 687): the
/// reference program, accuraterip-checksum.c, counts the first track from its 2,940th sample (place 5 × 588) and the
/// last to 2,940 before its end. The fake had the first from the 2,939th, as the server did, so the two agreed and a
/// real disc whose 2,939th sample isn't silence failed on track 1 alone. These answers are that definition's on a set
/// pattern, worked out apart from both.
/// </summary>
public sealed class CdChecksumTests
{
    [Test]
    public void The_fake_AccurateRips_checksums_are_the_reference_programs()
    {
        var s = new uint[20 * 588];
        for (uint k = 0; k < s.Length; k++) s[k] = unchecked(k * 2654435761u) ^ 0x9E3779B9u;
        Assert.Equal((0xD69C7B52u, 0xD88B0180u), FakeCd.Checksums(s, first: true, last: false));
        Assert.Equal((0x2E2CB638u, 0x303C249Bu), FakeCd.Checksums(s, first: false, last: false));
        Assert.Equal((0x8D2B903Au, 0x8E543D38u), FakeCd.Checksums(s, first: false, last: true));
        Assert.Equal((0x359B5554u, 0x36A31A1Du), FakeCd.Checksums(s, first: true, last: true));
    }
}
