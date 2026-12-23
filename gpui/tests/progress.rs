use dustwave_gpui::UpdateProgress;

#[test]
fn update_progress_tracks_chunks_and_restarts_without_assuming_a_length() {
    let mut progress = UpdateProgress::default();
    progress.advance(42);
    assert_eq!(progress.downloaded(), 42);
    assert_eq!(progress.percentage(), None);
    progress = UpdateProgress::new(Some(3));
    assert_eq!(progress.downloaded(), 0);
    progress.advance(1);
    assert_eq!(progress.percentage(), Some(33));
    progress.advance(3);
    assert_eq!(progress.percentage(), Some(100));
    assert_eq!(progress.downloaded(), 4);
}

#[test]
fn empty_or_extreme_content_lengths_do_not_divide_by_zero_or_wrap() {
    let mut unknown = UpdateProgress::new(Some(0));
    unknown.advance(1);
    assert_eq!(unknown.percentage(), None);

    let mut progress = UpdateProgress::new(Some(u64::MAX));
    progress.advance(u64::MAX - 1);
    assert_eq!(progress.percentage(), Some(99));
    progress.advance(2);
    assert_eq!(progress.downloaded(), u64::MAX);
    assert_eq!(progress.percentage(), Some(100));
}
